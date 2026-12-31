# StriderPlan — Custom Race & Training Planner

A 100% static, zero-build, client-side running planner built for **GitHub Pages**.

## Files
- `index.html` — App shell and layout
- `styles.css` — Light/dark theme variables and responsive athletic styles
- `app.js` — Race configurator, auto-pace & split calculator, drag-and-drop training schedule, workout logger, `localStorage` persistence, JSON backup/restore, and BYOE AI integration (Gemini & OpenAI-compatible endpoints)

## Deploy to GitHub Pages (2 Minutes)
1. Create a new public repository on GitHub (e.g. `striderplan`).
2. Upload or push `index.html`, `styles.css`, and `app.js` to the root of the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Initial StriderPlan commit"
   git branch -M main
   git remote add origin https://github.com/<your-username>/striderplan.git
   git push -u origin main
   ```
3. In your repository, go to **Settings → Pages**.
4. Under **Build and deployment → Source**, choose **Deploy from a branch**, select **`main`** and **`/ (root)`**, then click **Save**.
5. Your app will be live at `https://<your-username>.github.io/striderplan/` within about a minute.

## Privacy & API Keys
- All races, plans, workout logs, and optional AI API keys are stored **strictly in your browser's `localStorage`**.
- Use **Export JSON** regularly to back up your training history across devices.
- Never commit API keys to your GitHub repository.
