// The buttons beside the canvas while somebody plays by touch: what has no place to tap inside the picture.
// A screen lists its own in `touch(g)` as [action, label] (actions of keys.js); main.js adds Pause and Full screen.
import { isTouch, goFull } from './device.js';

export class TouchBar {
  constructor(input) {
    this.input = input;
    this.key = '';
    this.el = document.createElement('nav');
    this.el.id = 'bar';
    document.body.append(this.el);
    this.el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    // `stats` is held down; a finger may leave the button, or the button may go away under it
    for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => input.let(`bar${e.pointerId}`));
  }

  // once per frame; the page is only touched when something changed. null = no column at all (a match)
  show(list) {
    const on = isTouch() && !!list, key = on ? list.map((b) => b.join()).join('|') : 'off';
    if (key === this.key) return;
    this.key = key;
    document.body.classList.toggle('touch', on);
    this.el.replaceChildren(...(on ? list : []).map(([act, label]) => this.button(act, label)));
  }

  button(act, label) {
    const b = document.createElement('button');
    b.textContent = label;
    b.dataset.act = act;
    b.tabIndex = -1;
    if (act === 'full') b.addEventListener('pointerup', goFull); // lifting the finger is what the browser counts as a tap
    else b.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') this.input.touched();
      if (act === 'stats') this.input.hold(`bar${e.pointerId}`, act); else this.input.fire(act);
    });
    return b;
  }
}
