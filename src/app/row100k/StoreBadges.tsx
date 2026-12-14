/* THE TWO STORE BADGES, drawn the way they look everywhere else (owner, 2026-12-14: "can we get the
 * download the app on the App Store button to look more like it normally is? ... it looks the exact
 * same everywhere, and on here we don't have that ... And same thing with on Android. We can just
 * make the Google Play Store blanked out ... it's going to be available on like the 16th"). Black,
 * a thin grey edge, the store's mark, two lines of type. Google Play is faded and not a link until
 * PLAY_URL is set. No address in either. */

export const APP_STORE_URL = "https://apps.apple.com/app/id6838906689";
/* Set when ROW is in production on Google Play; until then the badge is faded. */
export const PLAY_URL: string | null = null;

const css = `
.sbadges{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
.sbadge{display:inline-block;line-height:0;border-radius:9px;transition:transform .12s ease}
.sbadge svg{display:block;height:54px;width:auto}
a.sbadge:hover,a.sbadge:focus-visible{transform:translateY(-1px)}
.sbadge-off{opacity:.32;filter:grayscale(1);cursor:default}
`;

const FONT = `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif`;

function AppStoreArt() {
  return (
    <svg viewBox="0 0 120 40" role="img" aria-label="Download on the App Store">
      <rect x=".5" y=".5" width="119" height="39" rx="6.5" fill="#000" stroke="#A6A6A6" />
      <g transform="translate(8.6 7.6) scale(1.04)" fill="#fff">
        <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" transform="scale(.92)" />
      </g>
      <text x="36" y="15.4" fill="#fff" fontFamily={FONT} fontSize="6.6" fontWeight="500" letterSpacing=".05">
        Download on the
      </text>
      <text x="35.4" y="29.6" fill="#fff" fontFamily={FONT} fontSize="14.2" fontWeight="600" letterSpacing="-.35">
        App Store
      </text>
    </svg>
  );
}

function PlayArt() {
  return (
    <svg viewBox="0 0 135 40" role="img" aria-label="Get it on Google Play">
      <rect x=".5" y=".5" width="134" height="39" rx="6.5" fill="#000" stroke="#A6A6A6" />
      <g transform="translate(10 8)">
        {/* The four-colour play mark. */}
        <path d="M.6.4C.3.7.2 1.2.2 1.8v20.4c0 .6.1 1.1.4 1.4l.1.1L12.1 12.3v-.3L.7.3z" fill="#00D7FE" />
        <path d="M15.9 16.1l-3.8-3.8v-.3l3.8-3.8h.1l4.5 2.6c1.3.7 1.3 1.9 0 2.6l-4.5 2.6z" fill="#FFCE00" />
        <path d="M16 16.1L12.1 12.2.6 23.6c.4.5 1.1.5 1.9.1L16 16.1" fill="#FF3A44" />
        <path d="M16 8.3L2.5.6C1.7.2 1 .2.6.7l11.5 11.5L16 8.3z" fill="#00F076" />
      </g>
      <text x="41" y="14.6" fill="#fff" fontFamily={FONT} fontSize="6.4" fontWeight="500" letterSpacing=".35">
        GET IT ON
      </text>
      <text x="40.4" y="29.4" fill="#fff" fontFamily={FONT} fontSize="14.4" fontWeight="500" letterSpacing="-.2">
        Google Play
      </text>
    </svg>
  );
}

export function StoreBadges({ className }: { className?: string }) {
  return (
    <div className={`sbadges${className ? ` ${className}` : ""}`}>
      <style>{css}</style>
      <a className="sbadge" href={APP_STORE_URL}>
        <AppStoreArt />
      </a>
      {PLAY_URL ? (
        <a className="sbadge" href={PLAY_URL}>
          <PlayArt />
        </a>
      ) : (
        <span className="sbadge sbadge-off" aria-disabled="true" title="Coming soon">
          <PlayArt />
        </span>
      )}
    </div>
  );
}
