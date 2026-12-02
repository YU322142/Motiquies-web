function revealLinkedDisclosure() {
  let id;
  try {
    id = decodeURIComponent(location.hash.slice(1));
  } catch {
    return;
  }
  const target = document.getElementById(id);
  const disclosure = target?.closest("details.guide-disclosure");
  if (!disclosure || disclosure.open) return;

  disclosure.open = true;
  requestAnimationFrame(() => target.scrollIntoView());
}

document.addEventListener("DOMContentLoaded", revealLinkedDisclosure);
window.addEventListener("hashchange", revealLinkedDisclosure);
