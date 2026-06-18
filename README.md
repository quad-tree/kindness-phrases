# kindness-phrases

An **open, community-curated** collection of kindness phrases — one plain CSV,
free to read, easy to translate, and open to contributions.

It powers the *phrase of the day* on **[kind.docuget.com](https://kind.docuget.com)**,
but the data is deliberately stack-free: it's just a CSV. Use it anywhere.

## The file

Everything lives in [`phrases.csv`](./phrases.csv) — **long format**, one row per
language so adding a translation (or a whole new language) is just appending rows:

| column | meaning |
|---|---|
| `phrase_key` | stable id shared across languages, e.g. `k0001` |
| `lang` | language code (`en`, `es`, `pt`, …) |
| `text` | the phrase itself |
| `author` | attribution, or empty for anonymous/original lines |
| `tags` | `;`-separated, e.g. `classic;giving` (free-form) |
| `contributor` | who added it (`seed`, a GitHub handle, an org) |
| `added_at` | `YYYY-MM-DD` |
| `status` | `approved` (live) or `pending` (under review) |

Every `phrase_key` must have at least an English (`en`) row; other languages are
optional and added as people contribute them.

## Contributing 🌼

1. Fork and edit `phrases.csv`.
2. **Add a phrase:** pick the next free `k####`, add an `en` row (and any
   translations you can). Set `contributor` to your handle and `status: pending`.
3. **Translate an existing phrase:** add a row with the *same* `phrase_key`, your
   `lang`, and the translated `text`.
4. Run the validator (below) and open a PR. Maintainers flip good rows to
   `approved`.

There's no bar for who can suggest a phrase. Keep it genuinely kind, attribute
honestly (leave `author` empty rather than guess), and avoid anything hateful.

## Validate

No database, no DuckDB, no build step — just Deno:

```bash
deno task validate                  # checks ./phrases.csv
deno task validate:remote <url>     # checks a published copy (e.g. the R2 URL)
```

It verifies the schema, flags duplicate `(phrase_key, lang)` pairs, requires an
`en` row per key, and prints per-language coverage so translators can see the gaps.
CI runs the same command on every PR.

## License

Phrases that are original to this repo are released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (public domain).
Quotations attributed to named authors are included as short quotations under fair
use / their original public-domain status; the attribution stays with the text.
