// Titres tranchés : deux copies du texte, coupées sur la même oblique que le logo.
export function entailler(elements) {
  const vue = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.firstElementChild.classList.remove('fermee'); vue.unobserve(e.target); } }), { threshold: .4 });
  for (const h of elements) {
    titrer(h, h.innerHTML, true); vue.observe(h);
  }
}

export function titrer(h, texte, fermee = false) {
  const b = document.createElement('span'); b.className = `entaille${fermee ? ' fermee' : ''}`;
  b.style.setProperty('--x', `${2.5 * texte.split('<br').length}em`);
  b.innerHTML = `<span class="e-haut">${texte}</span><span class="e-bas" aria-hidden="true">${texte}</span>`;
  h.replaceChildren(b);
}
