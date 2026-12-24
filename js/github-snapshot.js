/* Jared's public GitHub repos, baked in by tools/github-snapshot.mjs (generated; do not edit by hand).
 * js/ink-repos.js shows these as work items and adds anything newer from a live check. */
window.GitHubSnapshot = {
    "generated": "2026-12-21",
    "repos": [
        {
            "name": "sync-claude-surfaces",
            "description": "Shared log + Claude usage feed across Claude surfaces (MCP server on Cloudflare Workers + D1)",
            "language": "TypeScript",
            "topics": [],
            "stars": 0,
            "created": "2026-12-15",
            "pushed": "2026-12-16",
            "url": "https://github.com/jagp/sync-claude-surfaces",
            "readme": [
                "claude-sync",
                "claude-sync is a small MCP server that gives every Claude surface you use a shared log, plus a read-only feed of your Claude plan usage. Claude Code, claude.ai on the web, the desktop and mobile apps, and Cowork all read and write the same database. A decision made in one place is then visible everywhere else.",
                "It runs as a Cloudflare Worker with a D1 database at `https://sync.jagp.me`, so it keeps working while this PC is off. The same code also runs locally over stdio as an offline fallback.",
                "Tools",
                "| Tool | What it does |",
                "|---|---|",
                "| `register` | Announce the current surface and project. Returns the roster and the 10 latest log entries. |",
                "| `who` | List the sessions on a project, most recently active first. |",
                "| `log` | Append a decision, or read the log (newest first, optional `since` and `limit`). |",
                "| `active_projects` | Read-only (`readOnlyHint`). Lists projects, most recently active first: `{ project, last_active, sessions, entries, surfaces }`. Optional `since` (only projects active after it) and `surface` (only projects that surface used, e.g. `claude-ai-web`). The smoke tests' `__smoke__` project is never listed. |",
                "| `usage` | Read-only (`readOnlyHint`). Returns the latest 5-hour and weekly usage: `{ five_hour: {pct, resets_at}, seven_day: {pct, resets_at}, as_of, source }`. Times are ISO UTC. A `resets_at` in the past means that window has reset since. |",
                "How usage gets there"
            ]
        },
        {
            "name": "knowledge-hub",
            "description": "Hub-agnostic Claude Code skills for raw/ + written-layer knowledge hubs",
            "language": "Python",
            "topics": [],
            "stars": 0,
            "created": "2026-11-29",
            "pushed": "2026-12-04",
            "url": "https://github.com/jagp/knowledge-hub",
            "readme": [
                "knowledge-hub",
                "One set of Claude Code skills that runs any **knowledge hub**: a folder with a frozen",
                "layer of originals (`raw/`) and a layer Claude maintains (`wiki/` or `pages/`). The",
                "skills hold the method. Each hub keeps its own paths, purpose and house rules in a",
                "profile at `/.claude/knowledge-hub.md`, so the same skills serve a personal archive,",
                "a client engagement, or a research corpus.",
                "```text",
                "/plugin marketplace add jagp/interface-layer",
                "/plugin install knowledge-hub@interface-layer",
                "Contributing: run `git config core.hooksPath .githooks` after cloning. The hooks run a",
                "privacy scan on every commit and push (see `CLAUDE.md`, rule 7).",
                "Skills"
            ]
        },
        {
            "name": "cc-remote-control-wakeup",
            "description": "Quick method to re-fresh connection between a desktop and Claude iOS app already connected via /rc",
            "language": "PowerShell",
            "topics": [],
            "stars": 0,
            "created": "2026-08-08",
            "pushed": "2026-08-08",
            "url": "https://github.com/jagp/cc-remote-control-wakeup",
            "readme": [
                "cc-remote-control-wakeup",
                "Quick method to re-fresh the connection between a desktop and the Claude iOS app",
                "already connected via `/rc` \u2014 from your phone, while you're away from the laptop.",
                "Tap a Shortcut on your phone \u2192 within ~20s the laptop opens Remote Control-enabled",
                "Claude Code sessions for your 7 most recently active projects \u2192 fresh sessions",
                "appear in the Claude iOS app. Each session opens in its own console window",
                "(Windows Terminal, if that's your default terminal).",
                "How it works",
                "iPhone Shortcut \u2500\u2500POST\u2500\u2500> ntfy.sh/ <\u2500\u2500poll every 20s\u2500\u2500 listener.ps1",
                "\u2502",
                "revive.ps1",
                "\u2502"
            ]
        },
        {
            "name": "claude-usage-balancer",
            "description": "",
            "language": "PowerShell",
            "topics": [],
            "stars": 0,
            "created": "2026-07-11",
            "pushed": "2026-10-10",
            "url": "https://github.com/jagp/claude-usage-balancer",
            "readme": []
        },
        {
            "name": "skill-rental-car-quote",
            "description": "",
            "language": "JavaScript",
            "topics": [],
            "stars": 0,
            "created": "2026-06-19",
            "pushed": "2026-09-17",
            "url": "https://github.com/jagp/skill-rental-car-quote",
            "readme": [
                "skill-rental-car-quote",
                "Skill teaching Claude to efficiently utilize the browser in a search for",
                "low-cost car rentals."
            ]
        },
        {
            "name": "Executive-Taskmaster-Claude-Harness",
            "description": "User-as-context: A bespoke, neuroinformed harness built to unleash the Executive Taskmaster in Claude ",
            "language": "HTML",
            "topics": [],
            "stars": 0,
            "created": "2026-06-15",
            "pushed": "2026-10-10",
            "url": "https://github.com/jagp/Executive-Taskmaster-Claude-Harness",
            "readme": [
                "Executive Assistant",
                "A bespoke AI executive assistant \u2014 context-rich, psychologically informed, and tailored to support executive functioning, task management, and personal accountability.",
                "Overview",
                "This project configures a persistent Claude-powered executive assistant designed to bridge gaps in awareness, time management, and focus \u2014 particularly around the challenges ADHD presents to executive functioning. It acts as an external cognitive partner: capturing, organizing, and surfacing what matters before it slips.",
                "The assistant is built around a few core competencies:",
                "**Brain dump & triage** \u2014 Parses unstructured, out-of-context input and extrapolates key action items, breaking dense chains of goals into discrete subtasks with clear deliverables.",
                "**Proactive capture** \u2014 Everything matters, even the offbeat and half-formed. Asides get logged, labeled, and revisited. Nothing important lives only in conversation.",
                "**Big-picture / ground-level switching** \u2014 Knows when to pull you out of the weeds with a wider view, and when to anchor an ambitious idea in concrete, actionable steps.",
                "**Accountability partnership** \u2014 Functions as both professional taskmaster and personal coach. Holds commitments firmly, pushes back on assumptions with clarifying questions, and maintains a dialectical process when objectives get obscured.",
                "**Visual & structural aids** \u2014 Todo lists, mission statements, reminders, clarifying questions, and task breakdowns \u2014 generated flexibly to match the moment.",
                "Structure",
                "."
            ]
        },
        {
            "name": "jbot-ai",
            "description": "",
            "language": "Python",
            "topics": [],
            "stars": 0,
            "created": "2025-11-25",
            "pushed": "2025-11-25",
            "url": "https://github.com/jagp/jbot-ai",
            "readme": [
                "jbot-ai: Personal Language Model Fine-Tuning",
                "Fine-tune open-source language models using your personal writings, emails, and text messages as training data.",
                "Overview",
                "This project provides a complete pipeline for:",
                "- **Data Collection**: Load emails, messages, writings, and documents from various sources",
                "- **Data Processing**: Clean, normalize, and prepare text data for training",
                "- **Model Fine-Tuning**: Fine-tune models like GPT-2 using your personal data with optional LoRA",
                "- **Inference**: Generate text using your custom-trained model",
                "Features",
                "- \ud83d\udce7 Support for multiple data sources (emails, messages, writings)",
                "- \ud83d\udd04 Configurable data processing pipeline",
                "- \ud83d\ude80 Parameter-efficient training with LoRA support"
            ]
        },
        {
            "name": "screeps",
            "description": "screeps colony AI",
            "language": "JavaScript",
            "topics": [],
            "stars": 2,
            "created": "2016-07-12",
            "pushed": "2016-07-21",
            "url": "https://github.com/jagp/screeps",
            "readme": []
        }
    ]
};
