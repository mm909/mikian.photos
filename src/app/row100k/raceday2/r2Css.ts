/* RACE DAY 2's page (page.tsx, Race2Signup.tsx): cream, ink and the water
 * blue, the site's own (CLAUDE.md, "The site is cream, in the Rowtember
 * water blue"). The waves are the buttons; a taken place is a filled mark. */
export const r2Css = `
.row100k .r2-head{padding:36px 0 30px}
.row100k .r2-eye{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--water);margin:0 0 10px}
.row100k .r2-head h1{font-family:var(--row-archivo-black),sans-serif;font-size:clamp(48px,13vw,104px);line-height:.92;text-transform:uppercase;letter-spacing:-.02em;margin:0}
.row100k .r2-sub{font-size:18px;line-height:1.45;margin:16px 0 0;color:var(--ink-soft)}
.row100k .r2-sub a{color:var(--ink);text-decoration:underline;text-underline-offset:3px}
.row100k .r2{padding-bottom:56px}
.row100k .r2-waves{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
@media (max-width:560px){.row100k .r2-waves{grid-template-columns:1fr}}
.row100k .r2-wave{display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;font:inherit;color:var(--ink);background:transparent;border:2px solid var(--ink);padding:16px 16px 14px;cursor:pointer;transition:background 140ms ease,color 140ms ease}
.row100k .r2-wave:hover:not(:disabled){background:var(--water-pale)}
.row100k .r2-wave.on{background:var(--water);border-color:var(--water);color:var(--on-water)}
.row100k .r2-wave.full{opacity:.45;cursor:not-allowed}
.row100k .r2-wave-n{font-size:11px;letter-spacing:.14em;text-transform:uppercase;opacity:.75}
.row100k .r2-wave-time{font-family:var(--row-archivo-black),sans-serif;font-size:38px;line-height:1}
.row100k .r2-wave-kind{font-weight:700;font-size:16px;text-transform:uppercase;letter-spacing:.04em;margin-top:6px}
.row100k .r2-wave-line{font-size:14px;opacity:.8}
.row100k .r2-dots{display:flex;gap:5px;margin:12px 0 6px;flex-wrap:wrap}
.row100k .r2-dots i{display:block;width:14px;height:14px;border:1.5px solid currentColor;border-radius:50%}
.row100k .r2-dots i.t{background:currentColor}
.row100k .r2-left{font-size:11px;letter-spacing:.12em;text-transform:uppercase}
.row100k .r2-form{margin-top:22px;border-top:2px solid var(--ink);padding-top:18px;display:flex;flex-direction:column;gap:14px;max-width:480px}
.row100k .r2-form label{display:flex;flex-direction:column;gap:6px}
.row100k .r2-form label .mono{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--gray)}
.row100k .r2-form input:not([type=checkbox]){font:inherit;font-size:17px;padding:11px 12px;border:2px solid var(--ink);background:#fff;color:var(--ink);border-radius:0}
.row100k .r2-form input:focus{outline:2px solid var(--water);outline-offset:1px}
.row100k .r2-tick{flex-direction:row !important;align-items:center;gap:10px !important;font-size:15px}
.row100k .r2-tick input{width:20px;height:20px;accent-color:var(--water)}
.row100k .r2-tick a,.row100k .r2-mine a{color:var(--water)}
.row100k .r2-acts{display:flex;gap:10px;flex-wrap:wrap;margin-top:4px}
.row100k .r2-go{display:inline-block;font:inherit;font-weight:700;font-size:16px;text-transform:uppercase;letter-spacing:.06em;background:var(--water);color:var(--on-water);border:2px solid var(--water);padding:13px 22px;cursor:pointer;text-decoration:none}
.row100k .r2-go:hover:not(:disabled){background:var(--water-hover);border-color:var(--water-hover)}
.row100k .r2-go:disabled{opacity:.6;cursor:wait}
.row100k .r2-ghost{font:inherit;font-weight:700;font-size:14px;text-transform:uppercase;letter-spacing:.06em;background:transparent;color:var(--ink);border:2px solid var(--ink);padding:10px 16px;cursor:pointer}
.row100k .r2-ghost:hover:not(:disabled){background:var(--ink);color:var(--paper)}
.row100k .r2-mine{border:2px solid var(--water);padding:20px 20px 18px;margin-bottom:26px;background:var(--water-pale)}
.row100k .r2-mine-time{font-family:var(--row-archivo-black),sans-serif;font-size:46px;line-height:1;margin:0;color:var(--water)}
.row100k .r2-mine-time span{font-family:var(--row-mono),monospace;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:var(--ink);margin-left:8px;vertical-align:middle}
.row100k .r2-mine-line{font-size:16px;line-height:1.45;margin:10px 0 0}
.row100k .r2-mine .r2-acts{margin-top:16px}
.row100k .r2-note{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--gray);margin-top:16px}
.row100k .r2-err{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#b3261e;margin-top:14px}
`;
