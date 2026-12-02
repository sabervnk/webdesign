import React from 'react';
import {navigate} from './navigation';
import {prefetchRoute} from './routes';

type LinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: any;
  prefetch?: unknown;
  replace?: boolean;
  scroll?: boolean;
  legacyBehavior?: boolean;
};

const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  {href, prefetch, replace, scroll, legacyBehavior, onClick, onFocus, onPointerEnter, ...props}, ref,
) {
  const url = typeof href === 'string' ? href : href.pathname + (href.query ? '?' + new URLSearchParams(href.query) : '');
  function warmRoute() {
    if (prefetch === false || props.target === '_blank' || props.download !== undefined) return;
    const next = new URL(url, location.href);
    if (next.origin === location.origin && next.pathname !== location.pathname) {
      void prefetchRoute(next.pathname).catch(() => {});
    }
  }
  return <a ref={ref} href={url} {...props}
    onFocus={event => {
      onFocus?.(event);
      if (!event.defaultPrevented) warmRoute();
    }}
    onPointerEnter={event => {
      onPointerEnter?.(event);
      if (!event.defaultPrevented && event.pointerType === 'mouse') warmRoute();
    }}
    onClick={event => {
      onClick?.(event);
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target === '_blank' || props.download !== undefined) return;
      const next = new URL(url, location.href);
      if (next.origin !== location.origin) return;
      event.preventDefault();
      navigate(url, replace, scroll !== false);
    }}
  />;
});

export default Link;
