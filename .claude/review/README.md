# ROW Review: the one feed every chat writes to

Owner, 2026-12-16: "I just need a place to review a bunch of these screens that all get dev'd, and for all of these chats to be throwing stuff there for me to review ... or for questions that I have answered." And: "I just need to be a decision maker ... giving me 2 or 3 options that I just choose from." And: "being told when, hey, this feature, these screens are going live, is good. And I like that timeline that I can kind of scroll through."

The page: https://claude.ai/artifact/6WyLupYQQTgSVZNhSGh15v (artifact slug `2cacfc44-22fd-4b89-ae0d-99d2a276426d`, private to him). One timeline, newest first. He marks where he is caught up; the page remembers it on that device.

## What goes in

One entry per thing he should see. An entry is a JSON file in `entries/`, named `<yyyymmdd-hhmm-slug>.json`, its `id` the same as the file name:

- `kind`: `review` (screens to look at), `live` (something went live), `note` (anything else)
- `at` (ISO time, Pacific), `topic`, `chat` (which chat wrote it), `title`, `status` (one line: where it stands), `body` (short paragraphs, plain words)
- `figures`: `{ "n": 162, "cap": "...", "img": "img/162.png" }`. The number is the figure's number on the one register (`.claude/FIGURES.md`); take numbers there first, as ever. The image goes in `img/`, named by its number. PNG or JPEG.
- `decisions`: `{ "n": 9, "text": "...", "quote": "his words" }`. Something he decided, in one sentence, with his words. D numbers run on across the whole feed.
- `questions`: `{ "n": 2, "text": "...", "options": ["A", "B"], "pick": 0 }`. Two or three options, `pick` the one you would choose. Q numbers run on across the whole feed. When he answers, add `"answer": "..."` to the question and write the decision it became.

`node .claude/review/build.mjs` checks every entry, writes `feed.json`, and prints the next free Fig., D and Q numbers.

## Adding to it

1. Fetch main. Write the entry and its images. Run `node .claude/review/build.mjs`.
2. Commit `entries/`, `img/` and `feed.json` to main (your own commit, pushed by its hash).
3. Put the new files on the page: list the artifact's files (`list_files`), then `publish_files` to the same slug with `base_version` from `get_artifact`, sending `feed.json` and the new images (and `index.html` only if it changed). Patch mode keeps everything else.

To look before sending: `node .claude/review/serve.mjs` (or the `review-feed` entry in `.claude/launch.json`), http://localhost:4177.

## What it is not

Not a PDF and not a second register: figure numbers still come from `.claude/FIGURES.md`. Nothing here is linked from the site or the app. Keep copy short; he reads this on his phone.
