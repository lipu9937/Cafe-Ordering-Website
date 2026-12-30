// Small visual effects. They only add temporary elements to the page and never touch ordering or payment.
const ICONS = [[/cold|shake|juice|soda/i, '🥤'], [/coffee|espresso|cappuccino|latte/i, '☕'], [/tea|chai/i, '🍵'], [/sandwich/i, '🥪'], [/fries/i, '🍟'],
  [/wrap|roll/i, '🌯'], [/burger/i, '🍔'], [/pizza/i, '🍕'], [/brownie|chocolate/i, '🍫'], [/cake|dessert/i, '🍰'], [/snack/i, '🥨']];
export const foodIcon = m => (ICONS.find(([re]) => re.test(m.name)) || ICONS.find(([re]) => re.test(m.category)) || [0, '🍽️'])[1];
export const colorClass = c => 'c' + [...String(c)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 6;

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const temp = (cls, x, y, text = '') => {
  const el = document.createElement('span');
  el.className = cls; el.textContent = text; el.setAttribute('aria-hidden', 'true');
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  document.body.appendChild(el);
  return el;
};

document.addEventListener('click', e => {
  const button = e.target.closest?.('button');
  if (!button || button.disabled || calm()) return;
  const box = button.getBoundingClientRect();
  // keyboard clicks have no pointer position, so ripple from the middle of the button
  const x = e.clientX || box.left + box.width / 2, y = e.clientY || box.top + box.height / 2;
  const ripple = temp('ripple', x, y);
  setTimeout(() => ripple.remove(), 600);

  // "Add" on a menu card: the food flies to the order panel (or the bar at the bottom of a phone screen)
  const card = button.closest('.menu .item');
  if (!card) return;
  const target = [document.querySelector('.cartbar'), document.querySelector('aside')].find(t => t && t.getBoundingClientRect().top < window.innerHeight);
  const t = target?.getBoundingClientRect();
  const tx = t ? t.left + t.width / 2 : window.innerWidth / 2, ty = t ? t.top + 30 : window.innerHeight - 20;
  const fly = temp('fly', x, y, card.querySelector('.food')?.textContent || '🍽️');
  const done = () => fly.remove();
  fly.animate([
    { transform: 'translate(-50%,-50%) scale(1)' },
    { transform: `translate(calc(-50% + ${(tx - x) / 2}px), calc(-50% + ${(ty - y) / 2 - 90}px)) scale(1.7) rotate(180deg)`, offset: 0.5 },
    { transform: `translate(calc(-50% + ${tx - x}px), calc(-50% + ${ty - y}px)) scale(.5) rotate(360deg)`, opacity: 0.4 }
  ], { duration: 750, easing: 'cubic-bezier(.4,.1,.3,1)' }).finished.then(done, done);
}, true);
