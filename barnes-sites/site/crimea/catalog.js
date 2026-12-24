const filters = [...document.querySelectorAll('.filter')];
const cards = [...document.querySelectorAll('.card')];
const grid = document.querySelector('.grid');
const count = document.querySelector('.count');
filters.forEach(button => button.addEventListener('click', () => {
  const location = button.dataset.location;
  filters.forEach(filter => {
    const active = filter === button;
    filter.classList.toggle('active', active);
    filter.setAttribute('aria-pressed', String(active));
  });
  let visible = 0;
  cards.forEach(card => {
    card.hidden = location !== 'all' && card.dataset.location !== location;
    if (!card.hidden) visible++;
  });
  grid.classList.toggle('filtered', location !== 'all');
  const noun = visible === 1 ? 'проект' : visible >= 2 && visible <= 4 ? 'проекта' : 'проектов';
  count.textContent = `${visible} ${noun}`;
}));

(function () {
  'use strict';
  const select = document.querySelector('#mobile-location');
  if (!select) return;
  const buttons = [...document.querySelectorAll('.filters .filter')];
  select.addEventListener('change', () => {
    const button = buttons.find(item => item.dataset.location === select.value);
    if (button) button.click();
  });
  buttons.forEach(button => button.addEventListener('click', () => {
    select.value = button.dataset.location;
  }));
})();
