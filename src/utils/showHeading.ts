/**
 * Scrolls to a heading on the page and moves the focus to it, so that a keyboard or screen reader
 * goes on reading there. The heading needs this id, and a `scroll-mt-20` that keeps it clear of
 * the sticky header.
 */
export const showHeading = (id: string): void => {
  const heading = document.getElementById(id);
  if (!heading) return;
  heading.scrollIntoView();
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
};
