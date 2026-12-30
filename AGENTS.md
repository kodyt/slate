# Slate

Slate helps fans answer “Which games can I watch while I’m free?” Start with an iOS-first Expo, React Native and TypeScript app. Use mock NBA games, device-local favorites and a seven-day schedule. Keep game data behind a replaceable provider. Defer real feeds, accounts, notifications and live stats until requested.

## Orchestration

The main chat is the orchestrator. For multi-step feature work, delegate to these project agents. Keep routine edits in the main chat. Only the orchestrator delegates.

1. Ask slate_planner for a short plan, acceptance criteria and a proposed interface. Share the agreed interface and file ownership with both other agents.
2. Give slate_developer ownership of app code, dependencies, configuration and scripts. Have slate_tester design independent cases in parallel, then write tests once the scaffold is ready. Avoid concurrent writes to the same files. Scaffold without overwriting existing repository instructions.
3. Have slate_tester run checks and report failures. Route fixes to slate_developer and rerun affected checks. Review the integrated diff and report what ran, what remains unverified and how to launch locally.

If a named agent is unavailable, use a general subagent with the corresponding instructions from .codex/agents if possible. Otherwise perform the roles sequentially and disclose the fallback. Preserve unrelated changes.

## Watch window rules

Compare absolute timestamps, display local times and label projected finishes as estimates. Treat intervals as start-inclusive and end-exclusive. A game ending at the window start has zero overlap. Distinguish full game, catch the start, catch the ending, mid-game only and no overlap. Support windows crossing midnight and include games that started the prior day. Exclude postponed games from matches.
