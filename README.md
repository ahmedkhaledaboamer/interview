# Interview Prep

An interview preparation site built with React (Vite) and Tailwind CSS. It has study lessons, a quiz for each track, and a timed final exam, in Arabic and English with dark and light themes.

## Run

```bash
npm install
npm run dev
```

## Content

Each track lives in its own file, `src/data/tracks/<id>.json`, and loads only when it is opened. Track order and the final exam settings are in `src/data/tracks.json`. `npm run dev`/`build` regenerate the small index `src/data/tracks-meta.json` (names, lesson titles, quiz ids) that ships in the main bundle.

- `lessons[]`: `id`, `title`, `points`, `code`, plus optional `short` (short answer) and `section` (group heading).
- `quiz[]`: `id`, `question`, `options`, `answer` (index of the correct option), `explanation`.

Options are shuffled every time a quiz or exam starts.
