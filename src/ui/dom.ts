type Child = Node | string | null | false;
type Props = Record<string, unknown>;

/** Small element helper: on* props become listeners, the rest attributes. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'value') (el as HTMLInputElement).value = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...children.filter((c): c is Node | string => c !== null && c !== false));
  return el;
}

export interface Choice<T extends string> { value: T; label: string; icon?: string }

/** A row of buttons of which exactly one is pressed. */
export function choices<T extends string>(name: string, list: Choice<T>[], get: () => T, set: (v: T) => void, cls = 'segments') {
  const buttons = list.map((c) =>
    h('button', { type: 'button', class: 'choice', onclick: () => { set(c.value); sync(); } },
      c.icon ? h('span', { class: 'icon', html: c.icon }) : null, h('span', {}, c.label)));
  const el = h('div', { class: cls, role: 'group', 'aria-label': name }, ...buttons);
  const sync = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(list[i].value === get())));
  sync();
  return { el, sync };
}

export function slider(o: { label: string; min: number; max: number; step: number; get: () => number; set: (v: number) => void; format: (v: number) => string }) {
  const out = h('output', {});
  const input = h('input', { type: 'range', min: o.min, max: o.max, step: o.step, 'aria-label': o.label, oninput: () => { o.set(Number(input.value)); sync(); } });
  const sync = () => {
    input.value = String(o.get());
    const text = o.format(o.get());
    out.textContent = text;
    input.setAttribute('aria-valuetext', text);
    input.style.setProperty('--fill', `${((o.get() - o.min) / (o.max - o.min)) * 100}%`);
  };
  sync();
  return { el: h('label', { class: 'slider' }, h('span', { class: 'slider-head' }, h('span', {}, o.label), out), input), sync };
}
