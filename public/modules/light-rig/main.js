import { StudioScene } from './studioScene.js';
import { colors, createRig, keyFill, lightKeys, lightNames, limits, modes, normalizeRig, presets, sceneLimits } from './rig.js';
import { download, plotSVG, presetName, rigJSON, sheetHTML } from './sheetExport.js';

const STORAGE = 'lightrig.setup.v1';
const $ = id => document.getElementById(id);
const make = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const signed = n => (n > 0 ? '+' : '') + n;

const lightFields = {
  intensity: ['Power', n => `${n}%`], kelvin: ['Colour temperature', n => `${n} K`],
  distance: ['Distance', n => `${n.toFixed(2)} m`], azimuth: ['Azimuth', n => `${n}°`],
  elevation: ['Elevation', n => `${n}°`], coneAngle: ['Beam angle', n => `${n}°`],
  penumbra: ['Edge softness', n => `${Math.round(n * 100)}%`], decay: ['Falloff', n => n.toFixed(1)],
};
const sceneFields = {
  exposure: ['Exposure', n => `${signed(n)} stops`], ambient: ['Ambient', n => `${n}%`],
  floor: ['Floor gloss', n => `${n}%`], rotation: ['Turn subject', n => `${n}°`],
};
const gels = { 'No gel': '#ffffff', Amber: '#ffb04d', Red: '#ff4a3d', Magenta: '#ff268d', Violet: '#a855ff', Blue: '#36aaff', Green: '#4dff9a' };
const falseColors = [['95–100', '#ff2114'], ['80–95', '#ff8f0f'], ['65–80', '#faeb2b'], ['55–65', '#fa9ebf'], ['48–55', '#9ca6b0'],
  ['35–48', '#36d666'], ['20–35', '#0de8d1'], ['10–20', '#1fadfa'], ['3–10', '#2436d4'], ['0–3', '#330d61']];

let rig = createRig();
try {
  const saved = localStorage.getItem(STORAGE);
  if (saved) rig = normalizeRig(JSON.parse(saved));
} catch { /* A damaged or blocked save falls back to the default setup. */ }

let selected = 'key', mode = 'rgb', view = 'studio', studio;
let past = [], future = [], committed = JSON.stringify(rig);

function toast(text) {
  toast.node?.classList.remove('on');
  const node = $('export').open ? $('export-status') : $('toast');
  toast.node = node;
  node.textContent = text;
  node.classList.add('on');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('on'), 2600);
}

function commit(action) {
  const next = JSON.stringify(rig);
  if (next !== committed) {
    past = [...past.slice(-59), committed];
    future = [];
    save(next);
  }
  render(action);
}

function save(text) {
  committed = text;
  try { localStorage.setItem(STORAGE, text); } catch { /* Private mode: the setup lives until the tab closes. */ }
}

function travel(from, to) {
  if (!from.length) return;
  to.push(committed);
  save(from.pop());
  rig = JSON.parse(committed);
  render('preset');
}

function change(edit) {
  edit();
  rig.preset = 'custom';
  render();
}

function replace(next, message) {
  rig = next;
  commit('preset');
  if (message) toast(message);
}

// ---- Build the controls once; render() only updates their values.
const inputs = {};
function slider(parent, group, key, [label, format], [min, max, step], owner) {
  const id = `${group}-${key}`;
  const input = make('input', { type: 'range', id, min, max, step });
  const output = make('output');
  output.setAttribute('for', id);
  input.addEventListener('input', () => change(() => owner()[key] = Number(input.value)));
  input.addEventListener('change', commit);
  parent.append(make('div', { className: 'control' }, make('label', { htmlFor: id, textContent: label }), output, input));
  inputs[id] = () => {
    const value = owner()[key];
    input.value = value;
    input.style.setProperty('--fill', `${(value - min) / (max - min) * 100}%`);
    output.textContent = format(value);
    input.setAttribute('aria-valuetext', format(value));
  };
}

for (const [key, field] of Object.entries(lightFields)) {
  slider($('light-controls'), 'light', key, field, limits[key], () => rig.lights[selected]);
  if (key !== 'kelvin') continue;
  const picker = make('input', { type: 'color', id: 'gel' });
  const set = value => change(() => rig.lights[selected].gel = value);
  picker.addEventListener('input', () => set(picker.value));
  picker.addEventListener('change', commit);
  const swatches = Object.entries(gels).map(([name, value]) => {
    const b = make('button', { type: 'button', title: name, ariaLabel: name });
    b.style.setProperty('--c', value);
    b.addEventListener('click', () => { set(value); commit(); });
    return [b, value];
  });
  $('light-controls').append(make('div', { className: 'control' }, make('label', { htmlFor: 'gel', textContent: 'Gel' }), picker,
    make('div', { className: 'gels' }, ...swatches.map(([b]) => b))));
  inputs.gel = () => {
    picker.value = rig.lights[selected].gel;
    for (const [b, value] of swatches) b.ariaPressed = String(value === rig.lights[selected].gel);
  };
}
for (const [key, field] of Object.entries(sceneFields)) {
  slider($('scene-controls'), 'scene', key, field, sceneLimits[key], () => rig.scene);
}

const cards = Object.fromEntries(lightKeys.map(id => {
  const info = make('small');
  const pick = make('button', { type: 'button', className: 'pick' }, make('i'), lightNames[id], info);
  const toggle = make('button', { type: 'button', className: 'toggle', ariaLabel: `${lightNames[id]} on` });
  toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v9M6.500 7a8 8 0 1 0 11 0"/></svg>';
  const root = make('div', { className: 'fixture' }, pick, toggle);
  root.style.setProperty('--c', colors[id]);
  pick.addEventListener('click', () => select(id));
  toggle.addEventListener('click', () => power(id));
  $('fixtures').append(root);
  return [id, { root, pick, toggle, info }];
}));

function choices(parent, options, key, pick) {
  for (const [value, label] of Object.entries(options)) {
    const b = make('button', { type: 'button', textContent: label });
    b.dataset[key] = value;
    b.addEventListener('click', () => pick(value));
    parent.append(b);
  }
}
choices($('presets'), presets, 'preset', id => replace(createRig(id)));
choices($('modes'), modes, 'mode', setMode);

function press(parent, key, value) {
  for (const b of parent.querySelectorAll('button')) b.ariaPressed = String(b.dataset[key] === value);
}

function select(id) { selected = id; render('selection'); }
function power(id) {
  change(() => {
    const p = rig.lights[id];
    p.enabled = !p.enabled;
    if (p.enabled && !p.intensity) p.intensity = 50;
  });
  commit();
}

function setMode(next) {
  mode = next;
  studio?.setMode(mode);
  $('gear').disabled = mode !== 'rgb';
  press($('modes'), 'mode', mode);
  const legend = $('legend');
  legend.hidden = mode === 'rgb';
  const scale = mode === 'false-color' ? falseColors
    : [['100', '#800000'], ['75', '#ff8080'], ['50', '#80ff80'], ['25', '#8080ff'], ['0', '#000080']];
  legend.replaceChildren('IRE', ...scale.map(([text, color]) => {
    const chip = make('i');
    chip.style.background = color;
    return make('div', {}, chip, text);
  }));
}

function setView(next) {
  view = next;
  if ($('spin').ariaPressed === 'true') flip('spin');
  // Front is the photographer's camera, so it shows the picture without equipment.
  if (($('gear').ariaPressed === 'true') === (view === 'front')) flip('gear');
  studio?.setView(view);
  press($('views'), 'view', view);
}

function flip(id) {
  const on = $(id).ariaPressed !== 'true';
  $(id).ariaPressed = String(on);
  if (id === 'spin') { studio?.setSpin(on); if (on) press($('views'), 'view', ''); }
  else studio?.setGear(on);
}

function render(action) {
  studio?.update(rig, selected, action);
  for (const id of lightKeys) {
    const p = rig.lights[id], { root, pick, toggle, info } = cards[id];
    root.classList.toggle('selected', id === selected);
    root.classList.toggle('off', !p.enabled);
    pick.ariaPressed = String(id === selected);
    toggle.ariaPressed = String(p.enabled);
    info.textContent = p.enabled ? `${p.intensity}% ${p.kelvin} K` : 'Off';
  }
  for (const update of Object.values(inputs)) update();
  $('light-name').textContent = lightNames[selected];
  $('inspector').style.setProperty('--fixture', colors[selected]);
  $('enabled').checked = rig.lights[selected].enabled;
  const enabled = lightKeys.filter(id => rig.lights[id].enabled).length;
  $('active-lights').textContent = `${enabled}/${lightKeys.length} on`;
  $('ratio').textContent = keyFill(rig.lights);
  $('setup-name').textContent = presetName(rig);
  press($('presets'), 'preset', rig.preset);
  $('reset').title = `Reset to ${presets[rig.basePreset]}`;
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
}

$('reset').addEventListener('click', () => replace(createRig(rig.basePreset), `Reset to ${presets[rig.basePreset]}`));
$('undo').addEventListener('click', () => travel(past, future));
$('redo').addEventListener('click', () => travel(future, past));
$('enabled').addEventListener('change', () => power(selected));
$('spin').addEventListener('click', () => flip('spin'));
$('gear').addEventListener('click', () => flip('gear'));
$('views').addEventListener('click', e => { if (e.target.dataset.view) setView(e.target.dataset.view); });

const workspace = document.querySelector('main');
const panelSwitch = $('panel-switch');
const panelButtons = [...panelSwitch.querySelectorAll('button')];
for (const button of panelButtons) {
  button.addEventListener('click', () => {
    workspace.dataset.panel = button.getAttribute('aria-controls');
    for (const item of panelButtons) item.ariaPressed = String(item === button);
  });
}
workspace.dataset.panel = 'rig-panel';
panelSwitch.hidden = false;

const focusView = $('focus-view');
focusView.addEventListener('click', () => {
  const expanded = workspace.classList.toggle('viewport-expanded');
  focusView.ariaPressed = String(expanded);
  focusView.title = expanded ? 'Restore workspace' : 'Expand viewport';
});

const dialog = $('export');
let importAttempt = 0;
$('open-export').addEventListener('click', () => {
  importAttempt++;
  $('plot').innerHTML = plotSVG(rig);
  $('export-status').textContent = '';
  dialog.showModal();
});
$('close-export').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => {
  if (e.target !== dialog) return;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) dialog.close();
});
const fileName = () => 'lightrig-' + presetName(rig).toLowerCase().replaceAll(' ', '-');
const exporters = {
  sheet: () => download(`${fileName()}.html`, sheetHTML(rig, studio.frame()), 'text/html'),
  png: () => download(`${fileName()}.png`, studio.frame()),
  json: () => download(`${fileName()}.json`, rigJSON(rig), 'application/json'),
  copy: async () => {
    try { await navigator.clipboard.writeText(rigJSON(rig)); toast('Setup copied'); }
    catch { toast('The browser blocked the clipboard. Use Setup file instead.'); }
  },
  import: () => $('file').click(),
};
for (const b of dialog.querySelectorAll('[data-export]')) {
  const kind = b.dataset.export;
  b.addEventListener('click', () => exporters[kind]());
}
$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  $('file').value = '';
  if (!file) return;
  const attempt = ++importAttempt;
  const isCurrent = () => attempt === importAttempt && dialog.open;
  try {
    const text = await file.text();
    if (!isCurrent()) return;
    const next = normalizeRig(JSON.parse(text));
    dialog.close();
    replace(next, 'Setup opened');
  } catch (error) {
    if (isCurrent()) toast(error instanceof SyntaxError ? 'This file is not valid JSON.' : error.message);
  }
});

document.addEventListener('keydown', e => {
  if (dialog.open || e.repeat || e.target.matches?.('input[type=color], textarea, [contenteditable]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    return e.shiftKey ? travel(future, past) : travel(past, future);
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (/^[1-4]$/.test(key)) select(lightKeys[Number(key) - 1]);
  else if (key === 'v') power(selected);
  else if (key === 'm') setMode(Object.keys(modes)[(Object.keys(modes).indexOf(mode) + 1) % 3]);
  else if (key === 'r') setView(view);
  else if (key === 's') flip('spin');
  else if (key === 'g' && mode === 'rgb') flip('gear');
});

function reportStartup(message = '') {
  $('startup').dispatchEvent(new CustomEvent('studio-started', { detail: message }));
}

let bustAttempt = 0;
async function loadSubject() {
  const attempt = ++bustAttempt;
  const notice = $('subject-status');
  notice.hidden = true;
  const showRetry = () => {
    if (attempt === bustAttempt) notice.hidden = false;
  };
  const timer = setTimeout(showRetry, 6000);
  try {
    await studio.loadBust(attempt);
    if (attempt === bustAttempt) notice.hidden = true;
  } catch (error) {
    console.warn('Could not load the marble bust', error);
    showRetry();
  } finally {
    clearTimeout(timer);
  }
}

try {
  studio = new StudioScene($('view'), {
    onSelect: select,
    onMove: () => change(() => {}),
    onCommit: commit,
    onOrbit: () => press($('views'), 'view', ''),
  });
} catch (error) {
  console.error(error);
  reportStartup('LightRig needs WebGL. Try opening it in a browser with hardware acceleration enabled.');
}
setMode('rgb');
press($('views'), 'view', view);
render();
$('reset').disabled = false;
$('open-export').disabled = false;
if (studio) {
  for (const b of dialog.querySelectorAll('[data-export=sheet], [data-export=png]')) b.disabled = false;
  focusView.hidden = false;
  reportStartup();
  $('retry-subject').addEventListener('click', loadSubject);
  loadSubject();
}
