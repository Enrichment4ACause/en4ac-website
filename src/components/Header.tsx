import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

const registration = 'https://forms.gle/BU9ed6iPKSm2iHud6';
const discord = 'https://discord.gg/DMuy3Atmmc';

export type SitePage = 'home' | 'blog' | 'projects' | 'about';

interface JoinButtonProps {
  label?: string;
  placement?: 'header' | 'footer';
}

// "Join" button that splits into two choices: the club Discord and the registration form.
// Focus moves to the first choice; Escape or a click/focus outside closes it and returns focus.
export function JoinButton({ label = 'Join the club', placement = 'header' }: JoinButtonProps) {
  const [expanded, setExpanded] = useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const first = React.useRef<HTMLAnchorElement>(null);
  const container = React.useRef<HTMLDivElement>(null);
  const optionsId = React.useId();

  React.useEffect(() => {
    if (!expanded) return;
    first.current?.focus({ preventScroll: true });
    const dismissOutside = (event: PointerEvent | FocusEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setExpanded(false);
    };
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
    };
  }, [expanded]);

  const close = () => {
    setExpanded(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };

  return (
    <div
      ref={container}
      className={`join-split join-split-${placement}${expanded ? ' is-expanded' : ''}`}
      onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); close(); } }}
    >
      <button ref={trigger} className="btn btn-join" aria-hidden={expanded} tabIndex={expanded ? -1 : 0} aria-expanded={expanded} aria-controls={optionsId} onClick={() => setExpanded(true)}>
        {label}
      </button>
      {expanded && (
        <div className="join-options" id={optionsId} role="group" aria-label={label}>
          <a ref={first} className="join-option join-discord" href={discord} target="_blank" rel="noreferrer" aria-label="Join our Discord" title="Join our Discord">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.211.375-.445.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.618-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.994 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.11 13.11 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.099.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.891.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.334-.955 2.42-2.157 2.42Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.096 2.157 2.419 0 1.334-.946 2.42-2.157 2.42Z" /></svg>
            <span className="join-tooltip" aria-hidden="true">Discord</span>
          </a>
          <a className="join-option join-register" href={registration} target="_blank" rel="noreferrer" aria-label="Complete your registration" title="Complete your registration">
            <img src="/images/google-forms-logo.png" width="24" height="24" alt="" />
            <span className="join-tooltip" aria-hidden="true">Registration</span>
          </a>
        </div>
      )}
    </div>
  );
}

// Site header: logo, page links, join button. Below the desktop breakpoint the links move into a menu
// that closes on Escape, an outside click, or resizing back to desktop.
export function Header({ page = 'home' }: { page?: SitePage }) {
  const [open, setOpen] = useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const nav = React.useRef<HTMLElement>(null);
  const navId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: PointerEvent | FocusEvent) => {
      if (event.target instanceof Node && !nav.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false);
    };
    const dismissEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    const desktop = window.matchMedia('(min-width: 861px)');
    const onResize = () => { if (desktop.matches) setOpen(false); };
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', dismissEscape);
    desktop.addEventListener('change', onResize);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', dismissEscape);
      desktop.removeEventListener('change', onResize);
    };
  }, [open]);

  const close = () => setOpen(false);
  const current = (target: SitePage) => (page === target ? 'page' : undefined);

  return (
    <header className="header">
      <a className="logo" href="/" aria-label="Enrichment For A Cause home">
        <img src="/images/en4ac-logo.svg" alt="" width="32" height="32" />
        <span>en4ac</span>
      </a>
      <nav ref={nav} id={navId} className={open ? 'nav open' : 'nav'} aria-label="Main navigation">
        <a href="/projects" aria-current={current('projects')} onClick={close}>Projects</a>
        <a href="/blog" aria-current={current('blog')} onClick={close}>Blog</a>
        <a href="/about" aria-current={current('about')} onClick={close}>About</a>
        <a href="/#get-involved" onClick={close}>For nonprofits</a>
      </nav>
      <JoinButton />
      <button ref={trigger} className="menu-toggle" aria-label="Toggle navigation" aria-expanded={open} aria-controls={navId} onClick={() => setOpen(value => !value)}>
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>
    </header>
  );
}
