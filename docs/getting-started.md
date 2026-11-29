# Getting started

After [installation](installation.md), run:

```sh
npm run realitycheck -- scan examples/broken-react-app
npm run realitycheck -- scan examples/working-react-app
npm run realitycheck -- dashboard --root .
```

The broken example emits RC001, RC002, RC005, RC008 and RC010. For example, RC001 points to the profile button and explains that its callback resolves to an empty body. Run `npm run realitycheck -- explain RC001` for remediation.

For a clean JSON stream, run `node packages/cli/dist/index.js scan examples/broken-react-app --format json > audit.json`. Use **Import report** in the dashboard to review that report.
