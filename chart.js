const entries = [...document.querySelectorAll('main article')];
const buttons = [...document.querySelectorAll('.legend button')];
const grid = document.querySelector('#grid');
const undated = document.querySelector('#undated');
const broader = document.querySelector('#broader');
const totals = document.querySelector('#totals');
const text = node => node.textContent.trim().replace(/\s+/g, ' ');
const company = entry => entry.dataset.lab.replace('Google DeepMind', 'Google');
let selected = '';

function element(parent, tag, className, content = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  parent.append(node);
  return node;
}

// One column per quarter. Ranges use their first day.
const quarters = new Map();
const years = entries.map(entry => Number(entry.dataset.date.slice(0, 4)));
for (let year = Math.min(...years); year <= Math.max(...years); year++) {
  const group = element(grid, 'div', 'year');
  for (let q = 0; q < 4; q++) quarters.set(year + '-' + q, element(group, 'div', 'quarter'));
  element(group, 'span', 'tick', year);
}

const marks = entries.toReversed().flatMap(entry => {
  const {date, lab, outcome} = entry.dataset;
  const people = text(entry.querySelector('.members') || entry.querySelector('h3')).split(/, | & /);
  return people.map(name => {
    const [year, month] = date.split('-');
    const mark = month
      ? element(quarters.get(year + '-' + Math.floor((month - 1) / 3)), 'a', 'dot ' + outcome.toLowerCase())
      : element(undated, 'a', '', `${name} (${year})`);
    mark.href = '#' + entry.id;
    if (month) {
      mark.dataset.lab = lab;
      mark.title = [name, lab, text(entry.querySelector('aside > a')), text(entry.querySelector('summary'))].join(' · ');
      mark.setAttribute('aria-label', mark.title);
    }
    return {mark, entry};
  });
});

function render() {
  for (const entry of entries) {
    entry.hidden = (entry.dataset.link && !broader.checked) || (selected && company(entry) !== selected);
  }
  for (const {mark, entry} of marks) mark.hidden = entry.hidden;
  for (const button of buttons) button.setAttribute('aria-pressed', button.value === selected);
  const visible = marks.filter(({entry}) => !entry.hidden);
  const fired = visible.filter(({entry}) => entry.dataset.outcome === 'Fired').length;
  totals.textContent = `${visible.length} departure${visible.length === 1 ? '' : 's'} · ${visible.length - fired} resigned · ${fired} fired`;
  undated.hidden = !undated.querySelector('a:not([hidden])');
}

// A link should still reach an entry outside the current filters.
function revealTarget() {
  const target = document.getElementById(location.hash.slice(1));
  const entry = target?.closest('main article');
  if (!entry?.hidden) return;
  if (entry.dataset.link) broader.checked = true;
  selected = '';
  render();
  target.scrollIntoView();
}

for (const button of buttons) button.onclick = () => { selected = button.value; render(); };
broader.onchange = render;
window.addEventListener('hashchange', revealTarget);
render();
revealTarget();
