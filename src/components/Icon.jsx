// Small line icons, drawn in the same style as the six process steps.
const PATHS = {
  fumes: <path d="M14 40c-5-6 5-9 0-15s5-9 0-15M24 40c-5-6 5-9 0-15s5-9 0-15M34 40c-5-6 5-9 0-15s5-9 0-15" />,
  fish: <><path d="M5 24c7-10 19-12 29-4l8-6v20l-8-6c-10 8-22 6-29-4z" /><circle cx="15" cy="22" r="1.4" /></>,
  umbrella: <path d="M6 24a18 18 0 0136 0zM24 6V4M24 24v14a4 4 0 008 0" />,
  hotel: <path d="M10 42V10h20v32M30 20h8v22M6 42h36M16 17h3M22 17h3M16 24h3M22 24h3M16 31h3M22 31h3" />,
  sprout: <path d="M24 42V22M24 27c0-8-6-12-14-12 0 8 6 12 14 12zM24 22c0-7 5-10 12-10 0 7-5 10-12 10zM14 42h20" />,
  flask: <path d="M19 6h10M21 6v12L10 38a3 3 0 003 4h22a3 3 0 003-4L27 18V6M15 30h18" />,
  supply: <path d="M6 42h36M11 42V28M20 42V14M29 42V32M38 42V21" />,
  permit: <path d="M12 6h18l8 8v28H12zM30 6v8h8M18 28l5 5 8-10" />,
};

export default function Icon({ name, className = 'icon' }) {
  return <svg className={className} viewBox="0 0 48 48" aria-hidden="true">{PATHS[name]}</svg>;
}
