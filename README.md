# Sahayak AI Tutor

An AI teaching assistant for every school subject.

- **Ask the Tutor**: chat with 5 help styles (Explain, Step by step, Hint only, Check my answer, Explain like I'm 10). Students can add a photo of a question.
- **Quiz Me**: multiple-choice quizzes with instant marking and explanations.
- **Flashcards**: revision cards that flip when tapped.
- **Lesson Planner**: complete lesson plans for teachers.

## Files

```
sahayak/
├── public/
│   ├── index.html   page structure
│   ├── style.css    design (light and dark mode)
│   └── script.js    all app logic
├── server.js        Node server: hosts the site and talks to Claude
├── package.json
├── .env.example     settings template
└── README.md
```

## Run it

1. Install Node.js 18 or newer.
2. Get an API key from https://console.anthropic.com
3. In this folder:
   ```
   npm install
   cp .env.example .env     (on Windows: copy .env.example .env)
   ```
4. Open `.env` and paste your key after `ANTHROPIC_API_KEY=`.
5. Start it:
   ```
   npm start
   ```
6. Open http://localhost:3000

## Notes

- Opening `public/index.html` directly (without the server) still shows the page and the examples, but the AI buttons stay off.
- The API key lives only in `.env` on the server. Never put it in `script.js`.
- Each AI request costs a little API credit. `MAX_REQUESTS_PER_MINUTE` limits each device.
- To host online, deploy the folder to any Node host (Render, Railway, a school VPS) and set `ANTHROPIC_API_KEY` in the host's environment settings.
