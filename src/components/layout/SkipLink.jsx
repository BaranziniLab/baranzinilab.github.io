import './SkipLink.css';

/** First focusable element on every page: jumps keyboard users past the header to <main id="main">. */
export function SkipLink({ target = 'main', children = 'Skip to main content' }) {
  const onClick = (e) => {
    const el = document.getElementById(target);
    if (!el) return;
    e.preventDefault();
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'start' });
  };
  return (
    <a className="skip-link" href={`#${target}`} onClick={onClick}>
      {children}
    </a>
  );
}

export default SkipLink;
