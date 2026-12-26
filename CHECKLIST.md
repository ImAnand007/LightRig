# Checklist: LightRig

Checked on 25 December 2026. Update a line when it changes, and check the whole list before you publish.

7 done, 12 to do, 1 need you, 20 not needed.

## Tests and releases

| | Item | Status | Note |
|---|---|---|---|
| [ ] | CI/CD | To do | No git repository or automatic checks yet. |
| [ ] | Unit tests | To do | None yet. |
| [x] | Smoke tests | Done | The portfolio copy is opened by the portfolio test “projects”. |
| [ ] | Regression tests | To do | None yet. |
| [x] | Dependency audit | Done | 71 packages checked on 25 December: no known problems. |
| [ ] | Tested on several devices | To do | Not tested on a real phone or tablet. |
| [ ] | Tested on slow networks | To do | Not measured. |
| – | Staging environment | Not needed | Runs only on your PC. Needed once it is online. |
| [ ] | Rollback plan for bad deploys | To do | No git history. The 24 December backup in _backup_2026-12-24 is the only way back. |

## Security

| | Item | Status | Note |
|---|---|---|---|
| [x] | Auth on every endpoint | Done | No login needed. Only this PC can open it, tested on 25 December. A web host needs HOST=0.0.0.0. |
| [x] | Secrets kept out of the project | Done | Searched for key patterns and .env files on 25 December: none found. |
| – | Leaked keys rotated | Not needed | No leaked key was found. |
| – | Rate limiting | Not needed | Only serves files. |
| – | Email auth (SPF, DKIM, DMARC) | Not needed | Sends no email. |

## Running it

| | Item | Status | Note |
|---|---|---|---|
| – | Logging | Not needed | Only serves files on your PC. |
| [ ] | Error tracking | Needs you | Needs an account with an error tracking service, once it is online. |
| – | Alerting | Not needed | Nothing is running online. |
| – | Uptime monitoring | Not needed | Not online. |
| [ ] | Performance monitoring | To do | No measurements are kept. |
| – | Analytics | Not needed | Not online. |
| – | Spend caps and billing alerts | Not needed | Uses no paid service. |
| – | Database or data backup | Not needed | No database. |
| [x] | Restore actually tested | Done | The 24 December project backup was unpacked on 25 December: all 390 files across all projects came back. Work done after that date is not in it. |
| – | Caching | Not needed | Not online. |
| – | Custom domain and SSL | Not needed | Not online. |

## AI

| | Item | Status | Note |
|---|---|---|---|
| – | Evals | Not needed | No AI model. |
| – | Prompt injection tests | Not needed | No AI model. |
| – | Fallback when the model is down | Not needed | No AI model. |
| – | Token limits and context overflow | Not needed | No AI model. |

## Pages and people

| | Item | Status | Note |
|---|---|---|---|
| [ ] | 404, 500, empty and loading states | To do | Shows a message if 3D cannot start. An unknown address shows the plain Express 404. |
| [ ] | Accessibility | To do | Has status messages and respects reduced motion. No full keyboard or screen reader check. |
| [ ] | SEO and AEO (sitemap, robots.txt, structured data) | To do | Has a title and description, no structured data. |
| [ ] | OG images and favicon | To do | Has a favicon, no share image. |
| [x] | Optimised images | Done | Little to load. |
| [ ] | Privacy policy and terms | To do | Write a short privacy note before putting it online. |
| – | Cookie consent | Not needed | Sets no cookies. |
| – | People can delete their account and data | Not needed | No accounts. |
| – | Password reset | Not needed | No accounts. |
| – | Email verification | Not needed | No accounts. |
| [x] | README | Done | README.md |
