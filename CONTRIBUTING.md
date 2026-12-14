# Contributing

Thanks for contributing to Pairview.

## Development

Use Node.js 24 or newer:

```sh
npm install
npm run dev
```

Before opening a pull request, run:

```sh
npm run typecheck
npm test
npm run build
```

Keep changes focused and include tests for pairing, file-format, command-line, or preview behavior when applicable. Do not include personal photos, generated packages, preview caches, or credentials in commits.

## Releases

Pairview uses semantic versioning and remains on major version `0` during early development. Update `package.json`, `package-lock.json`, `package.nix`, `README.md`, and `CHANGELOG.md` together. Tag releases as `vX.Y.Z`.
