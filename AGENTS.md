# AGENTS.md: Gameia

Instructions for coding agents and contributors working in `Colorado-Startups/gameia`.

| Topic | Rule |
| --- | --- |
| Scope | Open-source Mother Gaia Character App Factory (`Apache-2.0`) built on `@colorado-startups/character-kit` |
| Runtime & Checks | Node `>=24`. Run `npm test` (`node --test "tests/*.test.mjs"`). CLI commands: `npm run forge`, `npm run pack` |
| Shipping | Branch off `main`, commit with `git commit -s` (DCO), push, and open a pull request. Never push directly to `main` |
| Public repo hygiene | Keep client IDs, bundle IDs, secrets, and private account values out of Git. Reuse `@colorado-startups/character-kit` primitives instead of duplicating shared code |
| Security | Use GitHub private vulnerability reporting on the **Security** tab; never file public security issues |
| Writing | Plain English, tables and diagrams first, zero em dashes or spaced en dashes |
