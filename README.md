<p align="center"><img src="docs/banner.png" alt="HackathonBuddy: your own hackathon tracker" width="100%"></p>

<p align="center">
  <a href="https://github.com/prabindersinghh/hackathonbuddy-harness/actions/workflows/test.yml"><img src="https://github.com/prabindersinghh/hackathonbuddy-harness/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <img src="https://img.shields.io/badge/licence-AGPL--3.0-2b5ea8" alt="Licence: AGPL-3.0">
  <img src="https://img.shields.io/badge/node-22%2B-2b5ea8" alt="Node 22 or newer">
  <img src="https://img.shields.io/badge/price-free-7fb800" alt="Free">
</p>

<p align="center"><b>Find hackathons that fit you, track the ones you enter, and get one email a day.</b><br>It runs on your computer, keeps your data there, and is free.</p>

<p align="center"><a href="#start">Start</a> &nbsp; <a href="#choose-what-you-want">Choose what you want</a> &nbsp; <a href="#get-the-daily-email">Daily email</a> &nbsp; <a href="#connect-your-own-ai-optional">Your own AI</a> &nbsp; <a href="https://hackathonbuddy.com">Website</a></p>

<table>
<tr>
<td width="62%"><img src="docs/tracker.png" alt="The tracker: your saved hackathons, then the best matches with a score"></td>
<td><img src="docs/email.png" alt="The daily email with the best matches"></td>
</tr>
<tr><td align="center">The tracker</td><td align="center">The daily email</td></tr>
</table>

## What it does

| | |
|---|---|
| **Finds** | Open hackathons, updated every hour, from [HackathonBuddy](https://hackathonbuddy.com) |
| **Matches** | Only what fits your subjects, cities, team size and time |
| **Scores** | How worthwhile each one is, out of 100, by rules you can read in [`src/score.ts`](src/score.ts) |
| **Tracks** | Saved, registered, shortlisted, finalist, won |
| **Emails** | One message a day, from your own Gmail |
| **Explores** | Searches the wider web with your own AI, if you connect one |

```mermaid
flowchart LR
  A[HackathonBuddy list] --> B[Matches your choices]
  X[Your own AI, optional] --> B
  B --> C[Score out of 100]
  C --> D[Tracker on your computer]
  C --> E[Daily email from your Gmail]
```

## Start

You need [Node.js 22](https://nodejs.org) or newer.

```
git clone https://github.com/prabindersinghh/hackathonbuddy-harness
cd hackathonbuddy-harness
npm install
cp .env.example .env
```

1. Sign up at [hackathonbuddy.com](https://hackathonbuddy.com). In Settings, under Your own copy, make a key.
2. Put it in `.env` as `HACKATHONBUDDY_KEY`.
3. Run `npm start` and open http://localhost:4100.

## Choose what you want

Edit `config.json`. An empty list means everything.

| Setting | Example | Meaning |
|---|---|---|
| `themes` | `["AI", "Health"]` | Subjects you like |
| `modes` | `["online"]` | `online`, `offline` or `hybrid` |
| `cities` | `["Pune"]` | For in-person events |
| `team` | `3` | How many of you will enter. 0 means not sure |
| `minDays` | `7` | Days you need before entry closes |
| `minPrizeInr` | `50000` | Smallest prize, in rupees |
| `beginnerOnly`, `freeOnly`, `hideWomenOnly` | `true` | Extra filters |
| `avoid` | `["quiz"]` | Words that rule an event out |

Subjects: AI, Web3, Health, Fintech, Hardware, Cybersecurity, Climate, Education, Agriculture, Social good, Gaming, Data, Design, Mobility, Space, Open innovation.

## Get the daily email

1. Make an [app password](https://myaccount.google.com/apppasswords) for your Gmail.
2. Put `GMAIL_USER` and `GMAIL_APP_PASSWORD` in `.env`.
3. Run `npm run email`. Add `-- --preview` to see it without sending.

To get it every morning with your computer off, make a **private** copy of this repository and follow the note at the top of `.github/workflows/daily-email.yml`.

## Connect your own AI (optional)

Set `ai.use` in `config.json`:

| Value | What it uses | Who pays |
|---|---|---|
| `none` | No AI. Everything above still works | Nobody |
| `claude-key` | A Claude API key in `.env` | You, by use |
| `openai-key` | An OpenAI API key in `.env` | You, by use |
| `claude-app` | Claude Code on this computer, with your own sign-in | Your plan's limits |
| `codex-app` | Codex on this computer, with your own sign-in | Your plan's limits |

The app choices start the official app and read its answer. This project never sees or stores your sign-in. An API key is the better choice for anything that runs by itself, so check your provider's terms.

**It stops at your limit.** `dailyTokens` and `monthlyTokens` cap what the AI may use. A full web search needs about 60,000 to 110,000 tokens. One search can end slightly over, so with an API key also set a spending limit with your provider.

## What is not here

This repository is the tracker and the harness. The HackathonBuddy website, its search agents, playbooks and coaches are separate and are not open source.

## Help

Found a mistake or have an idea? [Open an issue](https://github.com/prabindersinghh/hackathonbuddy-harness/issues). Run `npm test` before a pull request.

## Licence

[AGPL-3.0](LICENSE). Use it and change it freely. If you run a changed version for other people, share your changes too.
