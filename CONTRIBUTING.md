# Contributing

Thanks for looking. Spokely is a small research-driven product; the most useful contributions are:

1. **Annotation quality** — send a script + the score you expected, with a short reason. Open an issue with the `annotation` label.
2. **Research** — a citation, a counter-example, or a correction. The research notes are meant to be checked.
3. **Accessibility** — keyboard, screen reader, low vision, reduced motion, Chinese typography.
4. **Tests** — a failing edge case is worth more than a refactor.

## Local setup

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Run `pnpm lint`, `pnpm test`, and `pnpm build` before opening a PR. `pnpm e2e` runs Playwright against a mocked annotation API.

## Content rule

The product must never rewrite the user's words. If a change touches the tokenizer, normalizer, or renderer, add a test that flattens the output tokens and compares them with the input.

## Claims rule

We may say: “designed to make the prosody of your script explicit”, “a rehearsal aid”, “based on peer-reviewed research”.
We must not say: “proven to improve intelligibility”, “reduces accent bias”, “removes your accent”, “replaces a coach”.
