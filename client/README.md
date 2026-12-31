# CareerCrack website

React 19 and TypeScript, built with Vite. It talks to the Spring Boot API in [`../server`](../server).

To set it up and run it, see the [README at the root](../README.md). The website needs the API's address in
`client/.env`, as `VITE_API_BASE_URL`.

## Commands

| Command                | What it does                              |
| ---------------------- | ----------------------------------------- |
| `npm run dev`          | Development server                        |
| `npm run build`        | Production build, into `build/`           |
| `npm run preview`      | Serves that build                         |
| `npm test`             | Tests (Vitest)                            |
| `npm run typecheck`    | Type check                                |
| `npm run lint`         | ESLint                                    |
| `npm run format`       | Formats the code                          |
| `npm run format:check` | Checks the formatting without changing it |

CI runs the tests, the build, the format check, the linter, the type check and `npm audit`.

## Where things are

| Folder                | What is in it                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------- |
| `src/app`             | The frame around the pages: routes, navigation bar, login check, data cache                   |
| `src/api`             | The one HTTP client, query strings, and the data library's settings                           |
| `src/shared`          | What more than one feature uses: status lists, formatters, error text, hooks, UI pieces       |
| `src/features/<name>` | One feature: its pages and components, `api.ts` for requests and types, `queries.ts` for data |
| `src/test`            | What the flow tests share                                                                     |

A feature may use another's hooks but not its parts, with a few exceptions. They stay with their own feature because
`shared` imports nothing from a feature: the `CompanyPicker`, `ContactForm` and `EventForm` components, and the file
downloads in `transfer/api.ts` and `documents/api.ts`.

## How pages get their data

Pages read and change server data through the hooks in their feature's `queries.ts`, which use
[TanStack Query](https://tanstack.com/query). A change then updates the cache, or marks what it made stale so that it
is read again.

- Data is asked for when a page opens and forgotten when it closes. Nothing is retried, and nothing is read again just
  because the window gets focus. See `src/api/queryClient.ts`.
- Every sign-in gets its own cache (`src/app/SessionQueries.tsx`), so what one account loaded is never shown to the
  next.
- Work out what you can while rendering. Setting state from an effect is a lint error.
- A saved address becomes a link only if `isWebLink` (`src/shared/links.ts`) allows it.
- The API is told the user's time zone, so that "today" on the server is the user's today.

## Tests

Tests sit next to the code and are written in JavaScript; the type check does not cover them. The flow tests render
the whole app with `src/test/flows.jsx`, which stands in for the API and fails a test that makes a request it was not
told about.
