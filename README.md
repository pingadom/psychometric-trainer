# CogBench — Game-Based Psychometric Practice Suite

A zero-dependency, static web app for practicing the core cognitive psychology paradigms commonly used in modern game-based pre-employment assessments. Runs directly from `index.html` or on **GitHub Pages**.

> **Disclaimer:** This is an independent practice trainer implementing classic public-domain cognitive psychology tasks. It is not affiliated with, endorsed by, or a copy of Arctic Shores or any proprietary assessment provider.

## Included Modules (12)

| Module | Paradigm | Measured Skill |
| :--- | :--- | :--- |
| **Balloon Risk** | BART (Balloon Analogue Risk Task) | Risk calibration & reward sensitivity |
| **Impulse Control** | Go / No-Go | Response inhibition & reaction speed |
| **Direction Focus** | Eriksen Flanker | Selective attention & interference cost |
| **Rule Switcher** | Wisconsin Card Sorting (WCST) | Cognitive flexibility & perseveration |
| **Sequence Memory** | Corsi Block-Tapping | Visuospatial working memory span |
| **Lock Cracker** | Deductive Logic (Mastermind) | Analytical elimination & efficiency |
| **Dual Focus** | Task Switching | Mental agility & switch cost (ms) |
| **Energy Allocator** | EEfRT (Effort Expenditure for Rewards) | Effort-vs-reward allocation |
| **2-Back Stream** | N-Back | Working memory updating |
| **Tower Planner** | Tower of London | Forward executive planning |
| **Expression Reader** | Emotion Recognition | Affective / social cue perception |
| **Dial Lock** | Spinning Safe-Cracker | Visuomotor timing & precision |

## Run Locally

Open `index.html` directly in any browser, or serve locally:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploy to GitHub Pages

1. Initialize a git repository in this folder and push to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial CogBench psychometric practice suite"
   gh repo create psychometric-trainer --public --source=. --push
   ```
2. Enable GitHub Pages from the `main` branch root (`/`):
   - Via GitHub UI: **Settings → Pages → Source: Deploy from a branch (`main` / `/ (root)`)**.
   - Or via `gh` CLI:
     ```bash
     gh api repos/{owner}/psychometric-trainer/pages -X POST -f source[branch]=main -f source[path]=/
     ```
