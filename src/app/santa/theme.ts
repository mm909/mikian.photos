import { Fraunces } from "next/font/google";

/* THE SECRET SANTA LOOK (2026-11-29): the site's cream paper, a deep
 * holly red and a pine green, a serif for the names. Festive but quiet —
 * no snowflakes falling. Scoped under .santa. Rendered as the text child
 * of a style tag: no double quotes, apostrophes, angle brackets or
 * ampersands in this string. */

export const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
  variable: "--santa-serif",
});

export const PAPER = "#F6EFE2";

export const css = `
.santa,.santa *{box-sizing:border-box}
.santa{
  --paper:#F6EFE2; --card:#FBF7EE; --ink:#2B2118; --mute:#6E6052; --rule:#E2D6C2;
  --red:#8E2A21; --red-soft:#F1DCD3; --pine:#2F5D3A; --pine-soft:#DDE8DA;
  min-height:100vh;background:var(--paper);color:var(--ink);
  font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;
  font-size:17px;line-height:1.5;padding:28px 16px 64px;
}
.santa-wrap{max-width:580px;margin:0 auto}
.santa-wide{max-width:860px}
.santa-kicker{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--red);font-weight:700;margin:0 0 6px}
.santa h1,.santa h2,.santa-name{font-family:var(--santa-serif),Georgia,serif;font-weight:600;margin:0}
.santa h1{font-size:30px;line-height:1.15}
.santa h2{font-size:21px;margin:36px 0 10px}
.santa-sub{color:var(--mute);margin:6px 0 0}
.santa-rule{height:0;border:0;border-top:1px dashed var(--rule);margin:28px 0}
.santa-card{background:var(--card);border:1px solid var(--rule);border-radius:12px;padding:18px 18px 20px;margin-top:20px}
.santa-have{border-top:4px solid var(--red)}
.santa-have .santa-label{font-size:13px;color:var(--mute);margin:0}
.santa-have .santa-name{font-size:34px;line-height:1.1;color:var(--red);margin:2px 0 14px}
.santa-wants{white-space:pre-wrap;word-wrap:break-word;overflow-wrap:anywhere;margin:0}
.santa-wants a{color:var(--pine)}
.santa-empty{color:var(--mute);font-style:italic;margin:0}
.santa textarea{width:100%;min-height:180px;resize:vertical;font:inherit;line-height:1.5;color:var(--ink);background:#fff;border:1px solid var(--rule);border-radius:10px;padding:12px 14px}
.santa textarea:focus,.santa input:focus{outline:2px solid var(--pine);outline-offset:1px;border-color:transparent}
.santa-hint{display:flex;justify-content:space-between;gap:12px;font-size:13px;color:var(--mute);margin-top:6px}
.santa-saved{color:var(--pine)}
.santa-err{color:var(--red)}
.santa-person{padding:14px 0;border-top:1px solid var(--rule)}
.santa-person:first-child{border-top:0;padding-top:0}
.santa-person .santa-name{font-size:19px;margin:0 0 4px}
.santa-tag{display:inline-block;font-family:system-ui,sans-serif;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;border-radius:999px;padding:2px 8px;margin-left:8px;vertical-align:3px}
.santa-tag-you{background:var(--pine-soft);color:var(--pine)}
.santa-tag-them{background:var(--red-soft);color:var(--red)}
.santa-foot{margin-top:40px;font-size:13px;color:var(--mute);text-align:center}
.santa input[type=text],.santa input[type=email]{font:inherit;font-size:15px;color:var(--ink);background:#fff;border:1px solid var(--rule);border-radius:8px;padding:8px 10px;width:100%}
.santa-btn{font:inherit;font-size:15px;font-weight:600;border-radius:8px;padding:9px 16px;border:1px solid var(--ink);background:transparent;color:var(--ink);cursor:pointer}
.santa-btn:disabled{opacity:.45;cursor:default}
.santa-btn-red{background:var(--red);border-color:var(--red);color:#FBF6EC}
.santa-btn-pine{background:var(--pine);border-color:var(--pine);color:#FBF6EC}
.santa-btn-small{font-size:13px;padding:5px 10px}
.santa-link{background:none;border:0;padding:0;font:inherit;color:var(--pine);text-decoration:underline;cursor:pointer}
.santa-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.santa-table{width:100%;border-collapse:collapse;font-size:15px}
.santa-table td,.santa-table th{text-align:left;padding:10px 8px;border-top:1px solid var(--rule);vertical-align:top}
.santa-table th{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);border-top:0}
.santa-mono{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px;word-break:break-all;color:var(--mute)}
.santa-ok{color:var(--pine);font-weight:600}
.santa-no{color:var(--mute)}
.santa-confirm{background:var(--red-soft);border:1px solid var(--red);border-radius:10px;padding:14px;margin-top:14px}
.santa-groups{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.santa-chip{font-size:14px;border:1px solid var(--rule);border-radius:999px;padding:4px 12px;background:var(--card);color:var(--ink);text-decoration:none}
.santa-chip-on{border-color:var(--ink);font-weight:700}
@media (max-width:640px){
  .santa-table thead{display:none}
  .santa-table tr{display:block;border-top:1px solid var(--rule);padding:8px 0}
  .santa-table td{display:block;border:0;padding:3px 0}
}
`;
