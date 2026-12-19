const entries = [...document.querySelectorAll('main article[data-outcome]')];
function names(entry) {
  return (entry.querySelector('.members') || entry.querySelector('h2')).textContent.split(/, | & /);
}
const grid = document.querySelector('#grid');
const hint = document.querySelector('#hint');
const instruction = hint.textContent;
const broader = document.querySelector('#broader');
const zoom = document.querySelector('#zoom');
const day = 86400000;
const format = (ms, fields = {day: 'numeric', year: 'numeric'}) => new Date(ms).toLocaleDateString('en-GB', {
  timeZone: 'UTC', month: 'short', ...fields
});

// Dates are inclusive at both ends. A partial date spans its whole month or year.
function interval(value) {
  const [first, last = first] = value.split('/');
  const start = Date.parse(first);
  const [year, month, date] = last.split('-').map(Number);
  const end = date ? Date.parse(last) : Date.UTC(year, month || 12, 0);
  const label = first === last && first.length === 4 ? first :
    first === last && first.length === 7 ? format(start, {year: 'numeric'}) :
    start === end ? format(start) : format(start) + ' – ' + format(end);
  return {start, end, label};
}

const departures = entries.map(entry => ({
  people: names(entry), entry, ...interval(entry.dataset.date)
}));
const yearOf = ms => new Date(ms).getUTCFullYear();
const earliest = yearOf(Math.min(...departures.map(p => p.start)));
const latest = yearOf(Math.max(...departures.map(p => p.end)));
for (let year = earliest; year <= latest; year++) zoom.add(new Option(String(year)));

function element(parent, tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
}

function render() {
  const year = Number(zoom.value);
  const items = departures.filter(p => (broader.checked || !p.entry.dataset.link) &&
    (!year || (yearOf(p.start) <= year && yearOf(p.end) >= year)));
  const visible = new Set(items.map(item => item.entry));
  for (const entry of entries) entry.hidden = !visible.has(entry);
  const count = items.reduce((sum, item) => sum + item.people.length, 0);
  const fired = items.reduce((sum, item) =>
    sum + (item.entry.dataset.outcome === 'Fired' ? item.people.length : 0), 0);
  document.querySelector('#summary').textContent = `${count} departure${count === 1 ? '' : 's'} ↓`;
  document.querySelector('#timeline small').textContent = count
    ? 'Click a quote to open its source.' : 'No matching departures.';
  document.querySelector('#totals').textContent =
    `${count} departure${count === 1 ? '' : 's'} · ${count - fired} resigned · ${fired} fired`;
  grid.replaceChildren();
  hint.textContent = instruction;
  if (!items.length) {
    grid.style.height = '0';
    hint.textContent = 'No matching departures recorded for this year.';
    return;
  }
  const first = year || yearOf(Math.min(...items.map(p => p.start)));
  const from = Date.UTC(first, 0);
  const until = Date.UTC((year || latest) + 1, 0);
  const width = grid.getBoundingClientRect().width;
  const scale = ms => width * (ms - from) / (until - from);
  const step = year ? (width < 480 ? 2 : 1) : Math.ceil((latest - first + 1) * 44 / width);
  for (let i = 0; i < (year ? 12 : latest - first + 1); i += step) {
    const ms = year ? Date.UTC(year, i) : Date.UTC(first + i, 0);
    const tick = element(grid, 'span', 'tick', year ? format(ms, {}) : first + i);
    tick.style.left = scale(ms) + 'px';
  }

  // Pack from the baseline up without moving anyone along the time axis.
  const ends = [];
  for (const {entry, people, start, end, label} of items.sort((a,b) => a.start - b.start)) {
    const left = scale(Math.max(start, from));
    const right = scale(Math.min(end, until - day));
    const x = (left + right) / 2;
    // Reserve adjacent positions for a shared event, even when other dates are close.
    let level = 0;
    while (ends.slice(level, level + people.length).some(edge => edge > x - 12)) level++;
    const {lab, outcome, link, reason, basis} = entry.dataset;
    const date = ['Period', 'Resignation', 'Dismissal'].includes(basis) ? label : basis + ' ' + label;
    const bottom = 16 + level * 24;
    if (people.length > 1) {
      const line = element(grid, 'span', 'connector');
      line.dataset.lab = lab;
      Object.assign(line.style, {left: x + 'px', bottom: bottom + 'px',
        height: (people.length - 1) * 24 + 'px'});
    }
    people.forEach((name, i) => {
      ends[level + i] = x + 12;
      const dot = element(grid, 'a', 'dot ' + outcome.toLowerCase());
      dot.dataset.lab = lab;
      dot.href = '#' + entry.id;
      Object.assign(dot.style, {left: x + 'px', bottom: bottom + i * 24 + 'px'});
      const details = [name, lab, outcome, date, reason, link].filter(Boolean).join(' · ');
      dot.setAttribute('aria-label', details);
      dot.onfocus = dot.onmouseenter = () => hint.textContent = details;
      dot.onblur = dot.onmouseleave = () => hint.textContent = instruction;
    });
  }
  grid.style.height = (ends.length * 24 + 8) + 'px';
}

// A saved link should still reach an entry outside the default filter.
function revealTarget() {
  const entry = document.getElementById(location.hash.slice(1))?.closest('main article');
  if (!entry) return;
  if (entry.dataset.link) broader.checked = true;
  if (entry.hidden) zoom.value = '';
  render();
  document.getElementById(location.hash.slice(1)).scrollIntoView();
}
window.addEventListener('hashchange', revealTarget);
broader.onchange = zoom.onchange = render;
let previousWidth = grid.getBoundingClientRect().width;
new ResizeObserver(([{contentRect}]) => {
  if (previousWidth === contentRect.width) return;
  previousWidth = contentRect.width;
  render();
}).observe(grid);
render();
revealTarget();
