const timeline = [...document.querySelectorAll('main article')];
const entries = timeline.filter(entry => entry.dataset.outcome);
// The public roster and earlier entries use different versions of these names.
const aliases = new Map([
  ['Christopher Olah', 'Chris Olah'],
  ['Alexander Turner', 'Alex Turner'],
  ['Carroll L. Wainwright', 'Carroll Wainwright']
]);
function names(entry) {
  const roster = [...entry.querySelectorAll('dd')];
  const fields = roster.length ? roster : [entry.querySelector('h2')];
  return fields.flatMap(field => field.textContent.split(/, | & /))
    .map(name => aliases.get(name) || name);
}
const people = new Set(timeline.flatMap(names));
const statements = document.querySelectorAll('main blockquote').length;
document.querySelector('#summary').textContent =
  `${people.size} named people including signers · ${statements} statements ↓`;
const grid = document.querySelector('#grid');
const hint = document.querySelector('#hint');
const instruction = hint.textContent;
const grouping = document.querySelector('#grouping');
const dates = document.querySelector('#dates');
const zoom = document.querySelector('#zoom');
const day = 86400000;
const roles = new Map([
  ['Founders', 'Founders'],
  ['Executive', 'Executives'],
  ['Lead', 'Team leads'],
  ['Policy', 'Policy & advisory'],
  ['Research', 'Research'],
  ['Engineering', 'Engineering & security']
]);
const format = ms => new Date(ms).toLocaleDateString('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
});

// Dates are inclusive at both ends. A partial date spans its whole month or year.
function interval(value) {
  const [first, last = first] = value.split('/');
  const start = Date.parse(first);
  const [year, month, date] = last.split('-').map(Number);
  const end = date ? Date.parse(last) : Date.UTC(year, month || 12, 0);
  const label = first === last && first.length === 4 ? first :
    first === last && first.length === 7 ? format(start).slice(3) :
    start === end ? format(start) : format(start) + ' – ' + format(end);
  return {start, end, label};
}

function point(entry) {
  const {basis, date, band, reason} = entry.dataset;
  const statement = entry.querySelector('footer time').dateTime;
  const published = dates.value === 'statement';
  const period = interval(published ? statement : date);
  const description = published ? 'Statement' : basis;
  const label = description === 'Period' ? period.label : description + ' · ' + period.label;
  return {entry, ...period, label, lane: grouping.value === 'band' ? roles.get(band) : reason,
    reported: ['Reported', 'Announced', 'Notice'].includes(description)};
}

const earliest = Math.min(...entries.map(entry => Number(entry.dataset.date.slice(0, 4))));
const latest = Math.max(...entries.flatMap(entry => [
  Number(entry.dataset.date.split('/').pop().slice(0, 4)),
  Number(entry.querySelector('footer time').dateTime.slice(0, 4))
]));
for (let year = earliest; year <= latest; year++) zoom.add(new Option(String(year)));
for (const entry of entries) {
  entry.querySelector('aside a').textContent = point(entry).label;
}

function element(parent, tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
}

function drawMark(track, item, y) {
  const {entry, label, reported, x, left, right} = item;
  const {lab, outcome, link, reason, role} = entry.dataset;
  if (left !== right) {
    const bar = element(track, 'span', 'range');
    bar.dataset.lab = lab;
    Object.assign(bar.style, {left: left + 'px', width: (right - left) + 'px', top: y + 'px'});
  }
  const dot = element(track, 'a', 'dot ' + outcome.toLowerCase());
  dot.href = '#' + entry.querySelector('div').id;
  dot.dataset.lab = lab;
  dot.style.left = x + 'px';
  dot.style.top = y + 'px';
  if (reported) dot.classList.add('reported');
  if (left !== right) dot.classList.add('approximate');
  if (link) dot.classList.add(link === 'Mixed reasons' ? 'mixed' : 'unclear');
  if (names(entry).length > 1) {
    dot.classList.add('group');
    element(dot, 'span', '', names(entry).length);
  }
  const details = [entry.querySelector('h2').textContent, label, lab, role, outcome, reason, link]
    .filter(Boolean).join(' · ');
  dot.setAttribute('aria-label', details);
  dot.onfocus = dot.onmouseenter = () => hint.textContent = details;
  dot.onblur = dot.onmouseleave = () => hint.textContent = instruction;
}

function render() {
  const year = Number(zoom.value);
  const from = Date.UTC(year || earliest, 0);
  const until = Date.UTC((year || latest) + 1, 0);
  const items = entries.map(point).filter(p => p.end >= from && p.start < until);
  const count = status => items.filter(p => p.entry.dataset.outcome === status)
    .reduce((n, p) => n + names(p.entry).length, 0);
  const fired = count('Fired');
  const quit = count('Quit');
  document.querySelector('#totals').textContent =
    `${quit + fired} departures · ${quit} quit · ${fired} fired`;
  document.querySelector('#method').textContent = dates.value === 'statement'
    ? 'Each mark uses the publication date of the featured quote or joint letter.'
    : 'A small dot below a mark signals an approximate date. Bars span the interval around its midpoint. Underlined marks use a notice, announcement or report date. Year views include overlapping ranges.';
  hint.textContent = instruction;
  grid.replaceChildren();
  function row(title) {
    const container = element(grid, 'div', 'row');
    element(container, 'span', '', title);
    return element(container, 'div', 'track');
  }
  const axis = row(year || 'Year');
  const width = axis.getBoundingClientRect().width;
  const scale = ms => width * (ms - from) / (until - from);
  const ticks = [];
  if (year) {
    const step = width < 240 ? 3 : width < 480 ? 2 : 1;
    for (let m = 0; m < 12; m += step) {
      const ms = Date.UTC(year, m);
      ticks.push([ms, format(ms).slice(3, 6)]);
    }
  } else {
    const step = width < 260 ? 2 : 1;
    for (let y = earliest; y <= latest; y += step) ticks.push([Date.UTC(y, 0), y]);
  }
  function guides(track) {
    for (const [ms, label] of ticks) {
      const tick = element(track, 'span', 'tick');
      tick.style.left = scale(ms) + 'px';
      if (track === axis) element(tick, 'b', '', label);
    }
  }
  guides(axis);
  const lanes = grouping.value === 'band' ? roles.values() : new Set(entries.map(e => e.dataset.reason));
  for (const lane of lanes) {
    const points = items.filter(p => p.lane === lane);
    if (!points.length) continue;
    const track = row(lane);
    guides(track);
    // Keep x fixed. Pack intersecting date ranges into the first free track in their row.
    for (const p of points) {
      p.left = scale(Math.max(p.start, from));
      p.right = scale(Math.min(p.end, until - day));
      p.x = (p.left + p.right) / 2;
      p.low = Math.min(p.left - 2, p.x - 15);
      p.high = Math.max(p.right + 2, p.x + 15);
    }
    const ends = [];
    for (const p of points.sort((a, b) => a.low - b.low)) {
      const free = ends.findIndex(end => end <= p.low);
      p.level = free < 0 ? ends.length : free;
      ends[p.level] = p.high;
    }
    track.style.height = (ends.length * 31 + 14) + 'px';
    for (const p of points) drawMark(track, p, 22 + p.level * 31);
  }
}

for (const input of [grouping, dates, zoom]) input.onchange = render;
let previousWidth = grid.getBoundingClientRect().width;
new ResizeObserver(([{contentRect}]) => {
  if (previousWidth === contentRect.width) return;
  previousWidth = contentRect.width;
  render();
}).observe(grid);
render();
