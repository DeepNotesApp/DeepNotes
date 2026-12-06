const HEADER_OFFSET = 80;

/** Scrolls smoothly to the element with this id, below the fixed header. */
export function scrollToAnchor(anchor: string) {
  const target = document.getElementById(anchor);

  if (target == null) {
    return;
  }

  window.scrollTo({
    top: window.scrollY + target.getBoundingClientRect().top - HEADER_OFFSET,
    behavior: 'smooth',
  });
}
