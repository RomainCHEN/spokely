# CI workflow

`ci.yml` is the project's GitHub Actions workflow. It is kept here because the
current GitHub token does not have the `workflow` OAuth scope, so GitHub rejects
pushes that create `.github/workflows/ci.yml`.

To activate it, move it back with a token that has the `workflow` scope:

```bash
mkdir -p .github/workflows
git mv docs/ci/ci.yml .github/workflows/ci.yml
git commit -m "ci: activate GitHub Actions"
git push
```

The workflow runs `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm test`,
`pnpm build`, and the Playwright suite.
