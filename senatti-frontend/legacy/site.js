const menuButton = document.querySelector('.menu-toggle');
const mobileNav = document.querySelector('#mobile-menu');
function menu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  mobileNav.hidden = !open;
}
menuButton.addEventListener('click', () => menu(mobileNav.hidden));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !mobileNav.hidden) {
    menu(false);
    menuButton.focus();
  }
});
document.addEventListener('click', event => {
  if (!event.target.closest('.mast') && !mobileNav.hidden) menu(false);
});
window.matchMedia('(min-width: 701px)').addEventListener('change', event => {
  if (event.matches) menu(false);
});
const gallery = document.querySelector('[data-gallery]');
if (gallery) {
  const image = gallery.querySelector('#gallery-img');
  const views = gallery.querySelectorAll('[data-image]');
  for (const button of views) {
    button.addEventListener('click', () => {
      image.src = button.dataset.image;
      image.alt = button.dataset.alt;
      image.classList.toggle('sample', button.dataset.image.includes('-sample.'));
      for (const option of views) option.setAttribute('aria-pressed', String(option === button));
      document.querySelector('#gallery-status').textContent = button.dataset.alt;
    });
  }
}
const form = document.querySelector('#wait-form');
if (form) {
  const draft = document.querySelector('#draft-state');
  const nameInput = form.elements.namedItem('name');
  nameInput.addEventListener('input', () => nameInput.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.setCustomValidity('Please enter your name.');
      nameInput.reportValidity();
      return;
    }
    const email = form.elements.namedItem('email').value.trim();
    const look = form.elements.namedItem('look').value;
    const body = [
      'Hello Senatti,', '',
      'I would like to receive release updates for Collection 001 — Becoming.',
      '', 'Name: ' + name, 'Email: ' + email,
      ...(look ? ['Piece of interest: ' + look] : []), '', 'Thank you.'
    ].join('\n');
    document.querySelector('#draft-link').href = 'mailto:info@senatti.co?subject=' +
      encodeURIComponent('Becoming — waitlist request') + '&body=' + encodeURIComponent(body);
    form.hidden = true;
    draft.hidden = false;
    document.querySelector('#draft-heading').focus();
  });
  document.querySelector('#edit-request').addEventListener('click', () => {
    draft.hidden = true;
    form.hidden = false;
    nameInput.focus();
  });
}
