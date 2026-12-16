const entries = [...document.querySelectorAll('main article')];
const years = [...new Set(entries.map(entry => entry.dataset.year))].sort();
const grid = document.querySelector('#grid');
const hint = document.querySelector('#hint');
const instruction = hint.textContent;
const fired = entries.filter(entry => entry.dataset.outcome === 'Fired').length;
document.querySelector('#totals').textContent =
  `${entries.length} people · ${entries.length - fired} quit · ${fired} fired`;
grid.style.gridTemplateColumns = `minmax(6rem,1.8fr) repeat(${years.length},1fr)`;

function cell(label, kind) {
  const box = document.createElement('div');
  box.className = 'cell ' + kind;
  box.textContent = label;
  grid.append(box);
  return box;
}

cell('Concern', 'heading');
for (const year of years) cell(year, 'year');
for (const concern of new Set(entries.map(entry => entry.dataset.reason))) {
  cell(concern, 'label');
  for (const year of years) {
    const box = cell('', 'marks');
    for (const entry of entries) {
      const {lab, outcome, reason} = entry.dataset;
      if (entry.dataset.year !== year || reason !== concern) continue;
      const link = document.createElement('a');
      link.href = '#' + entry.querySelector('div').id;
      link.className = 'dot ' + outcome.toLowerCase();
      link.dataset.lab = lab;
      const label = [entry.querySelector('h2').textContent, lab, outcome,
        entry.querySelector('aside').textContent, reason].join(' · ');
      link.setAttribute('aria-label', label);
      link.onfocus = link.onmouseenter = () => hint.textContent = label;
      link.onblur = link.onmouseleave = () => hint.textContent = instruction;
      box.append(link);
    }
  }
}
