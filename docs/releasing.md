# Release preparation

1. Run build, lint, formatting, type checks, unit and integration suites, the Chromium suite and docs links.
2. Run RealityBench and inspect produced audit reports. Check the final staged diff and ignore local report data, environment files and browser artifacts.
3. Run `pnpm run package:check` to test the public package archives together in an isolated consumer. The dashboard is currently distributed in the source workspace.
4. Review the actual Git remote and confirm its identity and visibility before publishing anything. Obtain maintainer approval for pushing, visibility changes and publishing packages.
5. After an authorized release, verify the rendered README and images on GitHub.

The package-check workflow creates downloadable artifacts only. Repository and npm package publication require separate authorization.

After selecting a reviewed GitHub remote and authorizing publication, from the prepared checkout run:

```sh
git remote add origin <authorized-github-repository-url>
git remote -v
git push -u origin main
```

For an existing remote, inspect the remote and fetch its history before pushing. If it already contains changes, integrate them before publication.
