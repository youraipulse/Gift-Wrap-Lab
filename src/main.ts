import { loadFonts } from './fonts';
import { h } from './ui/dom';
import { paperTab } from './ui/paper';
import { state, type State } from './ui/state';
import { tagsTab } from './ui/tags';

const toast = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite', hidden: true });
let timer = 0;
const notify = (text: string, bad = false) => {
  toast.textContent = text;
  toast.classList.toggle('bad', bad);
  toast.hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(() => { toast.hidden = true; }, bad ? 7000 : 4000);
};

function start() {
  const sync = () => {
    paper.sync();
    tags.sync();
  };
  const paper = paperTab(sync, notify);
  const tags = tagsTab(sync, notify);

  const tabButton = (id: State['tab'], label: string) => h('button', { type: 'button', class: 'tab', 'aria-pressed': 'false', onclick: () => show(id) }, label);
  const tabs = { paper: tabButton('paper', 'Paper'), tags: tabButton('tags', 'Tags') };
  const action = h('button', { type: 'button', class: 'btn primary' });
  action.addEventListener('click', async () => {
    if (state.tab === 'paper') {
      action.setAttribute('aria-expanded', String(paper.toggleExport()));
      return;
    }
    action.disabled = true;
    action.textContent = 'Making the PDF';
    await tags.exportPdf();
    action.disabled = false;
    show(state.tab);
  });

  const show = (tab: State['tab']) => {
    state.tab = tab;
    paper.el.hidden = tab !== 'paper';
    tags.el.hidden = tab !== 'tags';
    paper.toggleExport(false);
    for (const [id, b] of Object.entries(tabs)) b.setAttribute('aria-pressed', String(id === tab));
    action.textContent = tab === 'paper' ? 'Export' : 'Export tags PDF';
    if (tab === 'paper') action.setAttribute('aria-expanded', 'false');
    else action.removeAttribute('aria-expanded');
    sync();
  };

  document.querySelector('#app')!.replaceChildren(
    h('header', {}, h('h1', {}, 'Gift Wrap Lab'), h('nav', { 'aria-label': 'Sections' }, tabs.paper, tabs.tags), action),
    paper.el, tags.el, toast);

  document.addEventListener('pointerdown', (e) => {
    if (!paper.exportBox.contains(e.target as Node) && e.target !== action && paper.toggleExport(false) === false && state.tab === 'paper') action.setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') paper.toggleExport(false);
    const el = e.target as HTMLElement;
    if (state.tab !== 'paper' || e.ctrlKey || e.metaKey || e.altKey || el.matches('input, textarea, select')) return;
    if (e.code === 'Space' && !el.matches('button')) {
      e.preventDefault();
      paper.roll();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      paper.nudgeSpacing(1);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      paper.nudgeSpacing(-1);
    }
  });
  show('paper');
}

loadFonts().catch(() => notify('Some fonts could not be loaded.', true)).finally(start);
