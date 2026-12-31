export function sanitizeRenderedDocx(container: HTMLElement): void {
  for (const element of container.querySelectorAll('script, iframe, object, embed')) {
    element.remove();
  }

  for (const element of container.querySelectorAll('*')) {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith('on') || name === 'srcdoc') {
        element.removeAttribute(attribute.name);
      }
    }
    if (element instanceof HTMLAnchorElement) {
      const href = element.getAttribute('href');
      if (href !== null && !isSafeLink(href)) {
        element.removeAttribute('href');
      }
    }
  }
}

function isSafeLink(href: string): boolean {
  try {
    const url = new URL(href, window.location.origin);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
