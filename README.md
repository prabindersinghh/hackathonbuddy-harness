# HackathonBuddy harness

Your own hackathon tracker and daily email. It runs on your computer, keeps your data there, and is free.

- **Finds:** open hackathons, updated every hour, from [HackathonBuddy](https://hackathonbuddy.com)
- **Matches:** only what fits your subjects, cities, team size and time
- **Scores:** how worthwhile each one is, out of 100, by rules you can read in `src/score.ts`
- **Tracks:** saved, registered, shortlisted, finalist, won
- **Emails:** one message a day, from your own Gmail
- **Explores:** searches the wider web with your own AI, if you connect one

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
