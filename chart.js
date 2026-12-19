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
  `${people.size} people incl. signers · ${statements} statements ↓`;
const grid = document.querySelector('#grid');
const hint = document.querySelector('#hint');
const instruction = hint.textContent;
const broader = document.querySelector('#broader');
const zoom = document.querySelector('#zoom');
const day = 86400000;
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

const departures = entries.flatMap(entry => names(entry).map(name => ({
  name, entry, ...interval(entry.dataset.date)
})));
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
  const fired = items.filter(p => p.entry.dataset.outcome === 'Fired').length;
  document.querySelector('#totals').textContent =
    `${items.length} departures · ${items.length - fired} quit · ${fired} fired`;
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
    const tick = element(grid, 'span', 'tick', year ? format(ms).slice(3, 6) : first + i);
    tick.style.left = scale(ms) + 'px';
  }

  // Pack from the baseline up without moving anyone along the time axis.
  const ends = [];
  for (const {entry, name, start, end, label} of items.sort((a,b) => a.start - b.start)) {
    const left = scale(Math.max(start, from));
    const right = scale(Math.min(end, until - day));
    const x = (left + right) / 2;
    const free = ends.findIndex(edge => edge <= Math.min(left - 2, x - 12));
    const level = free < 0 ? ends.length : free;
    ends[level] = Math.max(right + 2, x + 12);
    const bottom = (16 + level * 24) + 'px';
    if (left < right) {
      const line = element(grid, 'span', 'range');
      Object.assign(line.style, {left: left + 'px', width: (right - left) + 'px', bottom});
    }
    const {lab, outcome, link, reason, basis} = entry.dataset;
    const dot = element(grid, 'a', 'dot ' + outcome.toLowerCase());
    dot.href = '#' + entry.querySelector('div').id;
    Object.assign(dot.style, {left: x + 'px', bottom});
    const date = basis === 'Period' ? label : basis + ' ' + label;
    const details = [name, lab, outcome, date, reason, link].filter(Boolean).join(' · ');
    dot.setAttribute('aria-label', details);
    dot.onfocus = dot.onmouseenter = () => hint.textContent = details;
    dot.onblur = dot.onmouseleave = () => hint.textContent = instruction;
  }
  grid.style.height = (ends.length * 24 + 8) + 'px';
}

broader.onchange = zoom.onchange = render;
let previousWidth = grid.getBoundingClientRect().width;
new ResizeObserver(([{contentRect}]) => {
  if (previousWidth === contentRect.width) return;
  previousWidth = contentRect.width;
  render();
}).observe(grid);
render();
