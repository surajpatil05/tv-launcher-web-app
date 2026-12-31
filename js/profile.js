// Shows the signed-in Google picture on the profile buttons.
import { session } from './auth.js';
import { el } from './ui.js';

export function watchProfile() {
  const buttons = [...document.querySelectorAll('.profile')];
  const paint = () => {
    const user = session()?.user;
    buttons.forEach((button) => {
      button.querySelector('.avatar')?.remove();
      button.classList.remove('signed-in');
      if (!user?.avatar?.startsWith('https://')) return;
      const picture = el('img', { className: 'avatar', alt: '', referrerPolicy: 'no-referrer' });
      // The person icon stays until the picture has loaded.
      picture.onload = () => button.classList.add('signed-in');
      picture.onerror = () => picture.remove();
      picture.src = user.avatar;
      button.prepend(picture);
    });
  };
  document.addEventListener('account', paint);
  paint();
}
