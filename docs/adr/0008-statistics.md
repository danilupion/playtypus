# ADR-0008: Counting visits without saying whose they are

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

Whoever runs Playtypus wants to know how much it's used, and from where people come. A room's address has its code,
which is the key to it. The content security policy lets a page talk to nobody but its own site.

## Decision

- **Plausible,** which uses no cookies and stores nothing on the device. A deployment gives its address
  (`PLAUSIBLE_URL`); without it, nothing is counted and nothing is loaded.
- **Its own package counts in the page** (`@plausible-analytics/tracker`): the same code as the script it gives to
  paste, but of a version we choose, built with the app and tried by our tests.
- **Pages talk only to their own site.** It passes on what they count (`/_relay/views`), so the security policy stays as
  it was.
- **The server decides what is counted** (`apps/web/src/statistics/relay.ts`): only pages on its list, a room being
  `/r/:code` whichever it is. An address that isn't on the list may be a mistyped code, so it isn't counted. Whatever
  follows a `?` goes, and of the site that led here only its name is kept. It passes on fields it knows and drops the
  rest, whatever the page sends.
- **Only pages and how long they're open.** The package can also count forms, downloads and links to other sites. That's
  off, and the server drops anything else.
- **The visitor's IP address goes with it,** with the browser's name: Plausible uses them to tell visits apart within a
  day and to guess where they're from, and keeps neither. Never the cookies.
- **600 an hour from each address** are counted, and no more: anyone can say they've opened a page.
- **The privacy page says so** where visits are counted, and only there.

## Options considered

- **The installation snippet as it comes:** it sends each page's whole address, and with it the code of every room. It
  would also need the security policy opened to another host.
- **The same script, served by us:** whatever Plausible's server gives at that moment would run in our pages, untried.
- **`next-plausible`:** its proxy is set when the app is built, and an image doesn't know where it will run. It passes on
  the address whole.
- **Taking the code out in the page:** the page is where a mistake or an extension could send something else.
- **Counting matches played, and which games:** the server knows, but it's more than visits. It can be decided when
  somebody misses it.

## Consequences

- A new page has to be put on the list, and a test fails until it is.
- The site in Plausible has to be named after the host, or its events are refused.
- The deployment's web app, which reached nothing, now reaches Plausible.
