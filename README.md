<p align="center"><img src="docs/banner.png" alt="HackathonBuddy: your own hackathon tracker" width="100%"></p>

<p align="center">
  <a href="https://github.com/prabindersinghh/hackathonbuddy-harness/actions/workflows/test.yml"><img src="https://github.com/prabindersinghh/hackathonbuddy-harness/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <img src="https://img.shields.io/badge/licence-AGPL--3.0-2b5ea8" alt="Licence: AGPL-3.0">
  <img src="https://img.shields.io/badge/node-22%2B-2b5ea8" alt="Node 22 or newer">
  <img src="https://img.shields.io/badge/price-free-7fb800" alt="Free">
</p>

<p align="center"><b>Find hackathons that fit you, track the ones you enter, and get one email a day.</b><br>It runs on your computer, keeps your data there, and is free.</p>

<p align="center"><a href="#get-your-free-key">Your free key</a> &nbsp; <a href="#start">Start</a> &nbsp; <a href="#choose-what-you-want">Choose what you want</a> &nbsp; <a href="#get-the-daily-email">Daily email</a> &nbsp; <a href="#connect-your-own-ai-optional">Your own AI</a> &nbsp; <a href="https://hackathonbuddy.com">Website</a></p>

> **Up and running in 3 steps, about 5 minutes**
>
> 1. Get your free key at **[hackathonbuddy.com/key](https://hackathonbuddy.com/key)** (sign in with Google, press **Make a key**).
> 2. Install [Node.js 22](https://nodejs.org), then run:
>    ```
>    git clone https://github.com/prabindersinghh/hackathonbuddy-harness
>    cd hackathonbuddy-harness
>    npm install
>    npm run setup
>    ```
> 3. Run `npm start` and open **http://localhost:4100**. That's it.
>
> Stuck? See [If something goes wrong](#if-something-goes-wrong).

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

## Get your free key

Your copy gets its list of hackathons from HackathonBuddy, so it needs a free key. You make it once, in about a minute:

1. Open **[hackathonbuddy.com/key](https://hackathonbuddy.com/key)**.
2. Sign in with Google. This is the only sign-up, and it is free.
3. Press **Make a key**, then **Copy key**. It starts with `hb_`, and it is shown only once.
4. Keep it for the next step: `npm run setup` asks for it first.

**Keys last up to 30 days.** You choose 7, 15 or 30 days when you make one. When it runs out, make a new one on the same page (or in **Settings → Your own copy**) and run `npm run setup` again. Making a new key stops the old one.

Keep your key to yourself. It works 48 times a day, and a key used from too many places in one day is paused until the next day.

## Start

You need [Node.js 22](https://nodejs.org) or newer, and [your free key](#get-your-free-key).

```
git clone https://github.com/prabindersinghh/hackathonbuddy-harness
cd hackathonbuddy-harness
npm install
npm run setup
```

Setup asks a few questions and writes the files for you:

1. **Your HackathonBuddy key.** Paste the key you made. Setup checks it with the site straight away.
2. **Your email**, for the daily email. Optional.
3. **Your AI.** Optional. You only need it for an intelligent summary at the top of each email and a wider web search. Everything else works without it.

It can send you a test email at the end.

Then run `npm start` and open http://localhost:4100.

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
| `internshipOnly` | `true` | Only events that can lead to an internship or a PPI |
| `avoid` | `["quiz"]` | Words that rule an event out |
| `emailHour` | `8` | The daily email goes after this hour |

Subjects: AI, Web3, Health, Fintech, Hardware, Cybersecurity, Climate, Education, Agriculture, Social good, Gaming, Data, Design, Mobility, Space, Open innovation.

## Get the daily email

It comes from your own email account, to you. Nothing goes through HackathonBuddy.

`npm run setup` asks for your address and an app password, works out your provider (Gmail, Zoho, Yahoo, iCloud, or any other with SMTP), sends a test email, and can turn on the daily email. Gmail needs an [app password](https://myaccount.google.com/apppasswords), not your normal one, and two-step verification must be on.

| Command | What it does |
|---|---|
| `npm run email` | Sends today's email now. Add `-- --preview` to save it as `email.html` instead |
| `npm run daily -- on` | Sends it once a day, after `emailHour` in `config.json`. Your computer checks every hour, so if it was asleep the email comes when it wakes |
| `npm run daily -- off` | Stops it |

To get it with your computer off, make a **private** copy of this repository and follow the note at the top of `.github/workflows/daily-email.yml`.

## Connect your own AI (optional)

You only need an AI for the intelligent extras: a short summary at the top of each email, and a search of the wider web for hackathons the platforms miss. Finding, tracking and the daily email all work without one.

Set `ai.use` in `config.json`:

| Value | What it uses | Who pays |
|---|---|---|
| `none` | No AI. Everything above still works | Nobody |
| `claude-key` | A Claude API key in `.env` | You, by use |
| `openai-key` | An OpenAI API key in `.env` | You, by use |
| `claude-app` | Claude Code on this computer, with your own sign-in | Your plan's limits |
| `codex-app` | Codex on this computer, with your own sign-in | Your plan's limits |
| `ollama` | [Ollama](https://ollama.com) on this computer. Writes the summary; it cannot search the web | Nobody |

With any of these, each email starts with a two or three sentence summary of what suits you best. `npm run setup` sets this for you.

The app choices start the official app and read its answer. This project never sees or stores your sign-in. An API key is the better choice for anything that runs by itself, so check your provider's terms.

**It stops at your limit.** `dailyTokens` and `monthlyTokens` cap what the AI may use. A full web search needs about 60,000 to 110,000 tokens. One search can end slightly over, so with an API key also set a spending limit with your provider.

## How it works, and what is not here

Your copy asks HackathonBuddy for the list of open hackathons with your key, then does everything else on your own computer: matching, scoring, the tracker and the email. Your choices, your tracker and your email password never leave your computer.

This repository is only that tracker and harness. How HackathonBuddy finds hackathons, the website, its search agents, playbooks and coaches are separate and are not open source.

## If something goes wrong

| You see | What to do |
|---|---|
| `Add HACKATHONBUDDY_KEY to .env` | You have no key yet. [Get your free key](#get-your-free-key), then run `npm run setup`. |
| `That key is not valid` | The key was mistyped, or you made a newer one. Make a new key at [hackathonbuddy.com/key](https://hackathonbuddy.com/key) and run `npm run setup` again. |
| `Your key has expired` | Keys last up to 30 days. Make a new one at [hackathonbuddy.com/key](https://hackathonbuddy.com/key) and run `npm run setup` again. |
| `This key has been used 48 times today` | It works again tomorrow. Someone else may be using your key: make a new one. |
| `This key is being used from too many places today` | Someone else may have your key. Make a new one, which stops the old one. |

## Help

Found a mistake or have an idea? [Open an issue](https://github.com/prabindersinghh/hackathonbuddy-harness/issues). Run `npm test` before a pull request.

## Licence

[AGPL-3.0](LICENSE). Use it and change it freely. If you run a changed version for other people, share your changes too.
