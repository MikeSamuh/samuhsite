# Tests

`npm test` runs every unit test once. `npm run test:watch` reruns on save.
`npm run test:coverage` adds a coverage report in `coverage/`.
`npm run check` is the full set before a change goes out: typecheck, lint,
tests, build.

`tests/` mirrors `src/`. A test for `src/lib/lead.ts` is
`tests/lib/lead.test.ts`.

- `*.test.ts` runs in Node: lib modules, API routes, middleware.
- `*.test.tsx` runs in jsdom: components, pages, anything that needs a
  document.

Three guarantees, from `tests/setup/all.ts`:

1. **No network.** `fetch` rejects unless the test stubs it
   (`vi.stubGlobal("fetch", vi.fn(...))`).
2. **No real document store.** `@/lib/admin/store` is replaced by the store
   in memory in `tests/helpers/store.ts`, emptied before each test.
3. **The environment is put back** after each test. Set `process.env.X` in
   a test freely.

In jsdom, `tests/setup/dom.tsx` stands in for `next/navigation`,
`next/link`, `next/image`, `next/script`, `matchMedia`,
`IntersectionObserver` and `ResizeObserver`. Import `nav` and `media` from
it to set a pathname or a media query.

A test states what the code promises, in the code's own words and numbers.
It never invents a figure: every number asserted comes from the source or
from arithmetic on it.
