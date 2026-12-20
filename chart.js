const entries = [...document.querySelectorAll('main article[data-outcome]')];
function names(entry) {
  return (entry.querySelector('.members') || entry.querySelector('h2')).textContent.split(/, | & /);
}
const grid = document.querySelector('#grid');
const hint = document.querySelector('#hint');
const instruction = hint.textContent;
const broader = document.querySelector('#broader');
const zoom = document.querySelector('#zoom');
const view = document.querySelector('#view');
const plot = grid.parentElement;
const company = lab => lab === 'Google DeepMind' ? 'Google' : lab;
let highlight = '';
function emphasize() {
  for (const button of document.querySelectorAll('.legend button')) {
    button.setAttribute('aria-pressed', String(button.dataset.lab === highlight));
  }
  for (const mark of grid.querySelectorAll('[data-lab]')) {
    mark.classList.toggle('dim', !!highlight && company(mark.dataset.lab) !== highlight);
  }
}
for (const label of document.querySelectorAll('.legend [data-lab]')) {
  const button = document.createElement('button');
  button.dataset.lab = label.dataset.lab;
  button.textContent = label.textContent;
  button.onclick = () => {
    highlight = highlight === button.dataset.lab ? '' : button.dataset.lab;
    emphasize();
  };
  label.replaceWith(button);
}

function describe(mark, details, prompt) {
  mark.setAttribute('aria-label', details);
  let touch = false;
  mark.onpointerdown = event => touch = event.pointerType !== 'mouse';
  mark.onfocus = mark.onmouseenter = () => {
    if (!grid.querySelector('.selected')) hint.textContent = details;
  };
  mark.onblur = mark.onmouseleave = () => {
    if (!grid.querySelector('.selected')) hint.textContent = prompt;
  };
  mark.onclick = event => {
    if (!touch || event.detail === 0 || mark.classList.contains('selected')) {
      grid.querySelector('.selected')?.classList.remove('selected');
      hint.textContent = prompt;
      return;
    }
    event.preventDefault();
    grid.querySelector('.selected')?.classList.remove('selected');
    mark.classList.add('selected');
    hint.textContent = details + ' ';
    element(hint, 'a', '', 'Read account ↓').href = mark.href;
  };
}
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

function renderMonths(items, first, last, width) {
  const bars = view.value === 'bars';
  const months = Array.from({length: 12 * (last - first + 1)}, () =>
    ({count: 0, fired: 0, companies: new Map()}));
  for (const {start, end, entry, people} of items) {
    const date = new Date((start + end) / 2);
    const month = months[12 * (date.getUTCFullYear() - first) + date.getUTCMonth()];
    const {outcome} = entry.dataset;
    const lab = company(entry.dataset.lab);
    month.target ??= entry.id;
    month.count += people.length;
    if (outcome === 'Fired') month.fired += people.length;
    month.companies.set(lab, (month.companies.get(lab) || 0) + people.length);
  }

  const height = 190;
  const peak = Math.max(...months.map(m => m.count));
  const step = Math.ceil(peak / 5);
  const ceiling = Math.ceil(peak / step) * step;
  const y = count => height * count / ceiling;
  const slot = width / months.length;
  grid.style.height = height + 'px';
  for (let n = 0; n <= ceiling; n += step) {
    const guide = element(grid, 'div', 'guide');
    guide.style.bottom = y(n) + 'px';
    element(guide, 'span', '', n);
  }
  if (!bars) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const line = document.createElementNS(svg.namespaceURI, 'polyline');
    line.setAttribute('points', months.map((m,i) =>
      `${(i + .5) * slot},${height - y(m.count)}`).join(' '));
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', 'currentColor');
    line.setAttribute('stroke-width', '2');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(line);
    grid.append(svg);
  }

  const prompt = (plot.scrollWidth > plot.clientWidth ? 'Scroll sideways for more months. ' : '') + 'Select a month to read its first account.';
  hint.textContent = prompt;
  months.forEach(({count, fired, companies, target}, i) => {
    if (!count) return;
    const column = element(grid, 'a', 'month');
    column.href = '#' + target;
    Object.assign(column.style, {left: i * slot + 'px', width: slot + 'px'});
    const label = format(Date.UTC(first, i), {year: 'numeric'});
    const breakdown = [];
    for (const [lab, total] of [...companies].sort()) {
      breakdown.push((lab === 'Google' ? 'Google / DeepMind' : lab) + ' ' + total);
      if (bars) {
        const part = element(column, 'span', 'segment');
        part.dataset.lab = lab;
        part.style.height = y(total) + 'px';
      }
    }
    if (!bars) element(column, 'span', 'point').style.bottom = y(count) + 'px';
    const details = [label, count + (count === 1 ? ' departure' : ' departures'),
      (count - fired) + ' resigned', fired + ' fired', ...breakdown].join(' · ');
    describe(column, details, prompt);
  });
}

function render() {
  draw();
  emphasize();
}

function draw() {
  grid.closest('figure').dataset.view = view.value;
  const available = departures.filter(p => broader.checked || !p.entry.dataset.link);
  for (const option of zoom.options) {
    if (option.value) option.disabled = !available.some(p => yearOf(p.start) === Number(option.value));
  }
  if (zoom.selectedOptions[0]?.disabled) zoom.value = '';
  const year = Number(zoom.value);
  const selected = available.filter(p => !year || yearOf(p.start) === year)
    .sort((a,b) => (a.start + a.end) - (b.start + b.end));
  const labs = new Set(selected.map(item => company(item.entry.dataset.lab)));
  if (!labs.has(highlight)) highlight = '';
  for (const button of document.querySelectorAll('.legend button')) {
    button.hidden = !labs.has(button.dataset.lab);
  }
  const visible = new Set(selected.map(item => item.entry));
  for (const entry of entries) entry.hidden = !visible.has(entry);
  const count = selected.reduce((sum, item) => sum + item.people.length, 0);
  const fired = selected.reduce((sum, item) =>
    sum + (item.entry.dataset.outcome === 'Fired' ? item.people.length : 0), 0);
  document.querySelector('#summary').textContent = `${count} departure${count === 1 ? '' : 's'} ↓`;
  document.querySelector('#timeline small').textContent = count
    ? 'Click a quote for its source. Open Details for the AI concern and the evidence linking it to the departure.' : 'No matching departures.';
  document.querySelector('#totals').textContent =
    `${count} departure${count === 1 ? '' : 's'} · ${count - fired} resigned · ${fired} fired`;
  const items = selected.filter(p => p.entry.dataset.date.length > 4);
  const unknown = selected.filter(p => p.entry.dataset.date.length === 4);
  const note = document.querySelector('#undated');
  note.hidden = !unknown.length;
  note.replaceChildren();
  if (unknown.length) {
    note.append('Included in totals, month unknown · ');
    unknown.forEach(({entry, people}, i) => {
      if (i) note.append(', ');
      element(note, 'a', '', people.join(' & ') + ' (' + entry.dataset.date + ')').href = '#' + entry.id;
    });
  }
  grid.replaceChildren();
  hint.textContent = instruction;
  if (!items.length) {
    grid.style.height = '0';
    hint.textContent = count ? 'No confirmed months for this year.' : 'No matching departures recorded for this year.';
    return;
  }
  const first = year || yearOf(Math.min(...items.map(p => p.start)));
  const from = Date.UTC(first, 0);
  const until = Date.UTC((year || latest) + 1, 0);
  const months = 12 * ((year || latest) - first + 1);
  grid.style.setProperty('--minimum', months * 24 + 'px');
  const width = grid.getBoundingClientRect().width;
  if (view.value !== 'points') plot.scrollLeft = plot.scrollWidth;
  const scale = ms => width * (ms - from) / (until - from);
  if (view.value !== 'points') {
    const stride = year ? (width < 480 ? 2 : 1) : 3;
    for (let i = 0; i < months; i += stride) {
      const ms = Date.UTC(first, i);
      const label = !year && i % 12 === 0 ? yearOf(ms) : format(ms, {});
      element(grid, 'span', 'tick', label).style.left = (i + .5) * width / months + 'px';
    }
    return renderMonths(items, first, year || latest, width);
  }
  const step = year ? (width < 480 ? 2 : 1) : Math.ceil((latest - first + 1) * 44 / width);
  for (let i = 0; i < (year ? 12 : latest - first + 1); i += step) {
    const ms = year ? Date.UTC(year, i) : Date.UTC(first + i, 0);
    const tick = element(grid, 'span', 'tick', year ? format(ms, {}) : first + i);
    tick.style.left = scale(ms) + 'px';
  }

  // Pack from the baseline up without moving anyone along the time axis.
  const ends = [];
  for (const {entry, people, start, end, label} of items) {
    const left = scale(Math.max(start, from));
    const right = scale(Math.min(end, until - day));
    const x = (left + right) / 2;
    // Reserve adjacent positions for a shared event, even when other dates are close.
    let level = 0;
    while (ends.slice(level, level + people.length).some(edge => edge > x - 12)) level++;
    const {lab, outcome, link, reason, basis} = entry.dataset;
    const date = ['Period', 'Resignation', 'Dismissal', 'Last day'].includes(basis) ? label : basis + ' ' + label;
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
      describe(dot, details, instruction);
    });
  }
  grid.style.height = (ends.length * 24 + 8) + 'px';
}

// A saved link should still reach an entry outside the default filter.
function revealTarget() {
  const entry = document.getElementById(location.hash.slice(1))?.closest('main article');
  if (!entry || !entry.hidden) return;
  if (entry.dataset.link) broader.checked = true;
  if (zoom.value && !entry.dataset.date.startsWith(zoom.value)) zoom.value = '';
  render();
  document.getElementById(location.hash.slice(1)).scrollIntoView();
}
window.addEventListener('hashchange', revealTarget);
broader.onchange = zoom.onchange = view.onchange = render;
let previousWidth = plot.getBoundingClientRect().width;
new ResizeObserver(([{contentRect}]) => {
  if (previousWidth === contentRect.width) return;
  previousWidth = contentRect.width;
  render();
}).observe(plot);
render();
revealTarget();
