# The login that fails in the first tab

- Module: auth › Visualization (gallery), scenario id `the-login-that-fails-in-the-first-tab`
- Workflow: a bug report says that sign-in sometimes fails. You find the reason with two browser tabs, choose a fix, and a teammate tests it with a code from the error log.
- Invisible effects it reveals: two tabs share one place in `localStorage`; the authorization server compares the hash of the verifier with the challenge that it stored with the code; a login that works can still be unprotected.
- Concepts touched: PKCE Authorization Flow, OAuth 2.0 & OpenID Connect
- Sources: `docs/RESEARCH/Modern Authentication and Authorization Report.md` › "The Authorization Code Flow with PKCE" (lines 153 to 164). The report does not mention two tabs, a fixed verifier or `invalid_grant`, see "Prerequisites". The RFCs and simulations supply the rest, see "Claim sources".
- Quiz ids it supports: auth-q12 (the order of the flow), auth-q13 (an intercepted code) and auth-q30 (the comparison on the server), plus two new questions, `auth-q32` and `auth-q33`
- Status: draft, waiting for the owner's approval
- Ticket: #280

## Decided by the owner

1. **A sign-in bug with two tabs, then a choice between two fixes.**
2. **Two fixes**: one verifier for each login, stored under that login's own id (its `state`), or one fixed verifier for all logins, built into the app. `sessionStorage`, which is separate for each tab, is one sentence below the scenario. It is not a path.
3. **The drawing** shows everyone's data in fixed places: the browser with tab 1, tab 2 and storage; the authorization server with its codes and the challenge stored with each; the orders API with its last answer; Sam with the error log and Sam's last answer. Between them is the current request with its values, marked as going through the address bar or sent by the page. Long values are shortened, like `dBjf…`.
4. **2D only.**
5. **It replaces `PKCEFlow2D`** on Auth › Visualization. The page gets a scenario gallery and a new default tab. The short animation in the PKCE section stays, corrected, with a link to the scenario.
6. **Two quiz questions**, q32 and q33.
7. **One pull request with corrections to the Auth pages comes first.** Mistakes in the old tool are not corrected, because it is deleted.

The owner also approved the outline: the 20 beats below.

**The takeaway** (proposed here): "PKCE does not stop a code from leaking. It makes a leaked code useless, as long as every login has a new verifier that stays in the browser where the login started."

### Departure from the scenario rules

**Several entries on one beat.** The rules give a beat one `command` and one `output`. Here a beat can hold a click, a request and the server's part, so it has a list, `entries`. The shared shell already accepts several entries for one beat. The specs for #272 and #276 need the same.

## Prerequisites

The corrections pull request (decision 7) is merged before the scenario is built. Line numbers and texts were checked against `origin/main` at 41308fb. `S/` is `src/features/auth/components/sections/`, `V/` is `src/features/auth/components/visualizations/2d/`, `B/` is `src/features/backend/components/sections/`, "Report" is the research report named above. Where a text goes over two lines in the file, the first line is given. Text in the code font is exact.

**Text that this scenario would contradict, or that explains the same steps wrongly:**

| Where | Line | Text today | New text | Source |
|---|---|---|---|---|
| `S/PKCEFlow.tsx` | 33 | `then SHA-256 hashes it to produce the code_challenge.` | `then hashes it with SHA-256 and encodes the result as base64url to produce the code_challenge.` | RFC 7636 §4.2 |
| `S/PKCEFlow.tsx` | 42 | `Client redirects the user's browser to the IdP /authorize endpoint with client_id, requested scopes (openid profile), state parameter, and the code_challenge.` | `Client redirects the user's browser to the IdP /authorize endpoint with response_type=code, client_id, redirect_uri, the requested scopes (openid profile), state, code_challenge and code_challenge_method=S256. Without the method, the server assumes plain.` | RFC 6749 §4.1.1, RFC 7636 §4.3 |
| `S/PKCEFlow.tsx` | 69 | `The client makes a secure backend POST to the IdP /token endpoint, sending the authorization_code AND the original plaintext code_verifier.` | `The app sends a POST request to the /token endpoint with the authorization code and the original code_verifier. In a single-page app this request comes from the browser, not from a backend.` | RFC 10017 §6.3.1 |
| `S/PKCEFlow.tsx` | 78 | `The IdP SHA-256 hashes the received code_verifier and compares it to the code_challenge stored in Step 1. If they match, the entity redeeming the code is the same entity that requested it.` | `The IdP hashes the received code_verifier with SHA-256, encodes the hash as base64url and compares it to the code_challenge stored with the code. If they match, the sender knows the verifier that belongs to this login.` | RFC 7636 §4.4, §4.6 |
| `S/PKCEFlow.tsx` | 132 | `Step through the most secure OAuth 2.0 flow for SPAs and mobile apps — watch how PKCE mathematically prevents authorization code interception.` | `Step through the OAuth 2.0 flow for apps that cannot keep a secret, and see why an intercepted authorization code is useless without the verifier.` | RFC 7636 §1; RFC 10017 §6.1.4.3, §6.3.4.3 (a BFF is recommended for sensitive apps) |
| `S/PKCEFlow.tsx` | 355 | `The SHA-256 hash produces` | `Its SHA-256 hash, encoded as base64url, is` | RFC 7636 §4.2 |
| `S/PKCEFlow.tsx` | 362 | `code_verifier (secret, never sent to IdP during auth)` | `code_verifier (secret, sent only in the token request)` | RFC 7636 §4.3, §4.5 |
| `S/PKCEFlow.tsx` | 368 | `SHA-256( code_verifier ) → code_challenge` | `BASE64URL( SHA-256( code_verifier ) ) → code_challenge` | RFC 7636 §4.2 |
| `S/PKCEFlow.tsx` | 373 | `code_challenge (sent to IdP in Step 1)` | `code_challenge (sent to IdP in Step 2)` | the page's own step counter |
| `S/PKCEFlow.tsx` | 382 | `SHA-256(received_verifier) === stored_challenge ✓` | `BASE64URL(SHA-256(received_verifier)) === stored_challenge ✓` | RFC 7636 §4.6 |
| Report | 155 | `PKCE mathematically neutralizes the risk of authorization code interception by dynamically generating a new secret for every single login attempt.` | `PKCE does not prevent the interception of an authorization code. It makes an intercepted code useless, because redeeming it requires a secret that is new for every login.` | RFC 7636 §1, §1.1 |
| Report | 159 | `It then hashes this string using the SHA-256 algorithm to create a code\_challenge.` | `It then hashes this string using the SHA-256 algorithm and encodes the hash as base64url without padding to create a code\_challenge.` | RFC 7636 §4.2 |
| Report | 160 | `The URL includes the application's client\_id, the requested scopes (e.g., openid profile), and the newly generated code\_challenge.` | `The URL includes response\_type=code, the application's client\_id and redirect\_uri, the requested scopes (e.g., openid profile), the newly generated code\_challenge and code\_challenge\_method=S256. Without the method, the server assumes plain.` | RFC 6749 §4.1.1, RFC 7636 §4.3 |
| Report | 163 | `The application makes a secure, backend POST request to the IdP's token endpoint.` | `The application makes a POST request to the IdP's token endpoint. In an SPA, the browser sends it.` | RFC 10017 §6.3.1 |
| Report | 164 | `The IdP hashes the received code\_verifier and compares it to the code\_challenge it stored during Step 2\. If they match mathematically, the IdP is assured that the entity redeeming the code is the exact same entity that requested it.` | `The IdP hashes the received code\_verifier, encodes the hash as base64url and compares it to the code\_challenge that it stored with the code. If they match, the IdP knows that the sender holds the verifier that belongs to this code.` | RFC 7636 §4.4, §4.6 |
| Report | 232 | `hashes it (SHA-256) to create a code\_challenge.` | `hashes it (SHA-256) and encodes the hash as base64url to create a code\_challenge.` | RFC 7636 §4.2 |
| Report | 233 | `transmitting the client\_id, state parameter, and the code\_challenge.` | `transmitting response\_type=code, the client\_id, redirect\_uri, state parameter, the code\_challenge and code\_challenge\_method=S256.` | RFC 7636 §4.3 |
| Report | 236 | `Client executes a secure backend HTTP POST to the IdP's /token endpoint` | `Client sends an HTTP POST (in an SPA, from the browser) to the IdP's /token endpoint` | RFC 10017 §6.3.1 |
| Report | 237 | `IdP hashes the received code\_verifier and validates that it perfectly matches the previously stored code\_challenge.` | `IdP hashes the received code\_verifier, encodes the hash as base64url and checks that it equals the code\_challenge stored with the code.` | RFC 7636 §4.6 |

**Text the report needs**, after line 164. Without it, the scenario's main point has no place in the report:

> **One verifier for each login.** The verifier has to be new for every login and has to belong to that login. An application that stores it under one fixed name in `localStorage` loses the first verifier when a second login starts in another tab. The first tab then sends the wrong verifier, and the IdP answers with `invalid_grant` ([RFC 7636, section 4.6](https://www.rfc-editor.org/rfc/rfc7636.html#section-4.6)). An application can store each verifier under the `state` of its login instead. A fixed verifier for all logins also avoids the error, but anyone can read it in the application's JavaScript, so it no longer protects a leaked code. The challenge "MUST be transaction-specific", and servers are only "encouraged" to detect constant values ([RFC 9700, section 2.1.1](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1)).

**Same pull request, but the scenario does not depend on it:**

| Where | Line | Text today | New text | Source |
|---|---|---|---|---|
| `S/BFFPattern.tsx` | 90 | `The access token was never exposed to the browser—completely neutralizing XSS token theft.` | `The access token was never exposed to the browser, so a script cannot steal it. A malicious script can still send requests through the BFF while the page is open.` | RFC 10017 §5.1.4, §6.1.4.1 |
| `S/BFFPattern.tsx` | 357 | `Without BFF (Insecure)` | `Without BFF (tokens in the browser)` | RFC 10017 §8 |
| `S/BFFPattern.tsx` | 360 | `Tokens stored in` | `Tokens stored where JavaScript can use them, for example in` | RFC 10017 §8 |
| `S/BFFPattern.tsx` | 377 | `prevents CSRF` | `keeps the cookie out of cross-site requests, but not out of requests from other subdomains of the same site` | RFC 10017 §6.1.3.3.1 |
| Report | 174 | `This pattern effectively neutralizes XSS token theft.` | `This pattern effectively neutralizes XSS token theft, but a malicious script can still send requests through the BFF.` | RFC 10017 §5.1.4, §6.1.4.2 |
| `S/OAuthOIDC.tsx` | 46 | `The access token contains no verifiable user identity.` | `The access token is meant for the API. It does not tell the app who signed in.` | RFC 9068 §2.2: a JWT access token has a required `sub` |
| `S/OAuthOIDC.tsx` | 62 | `(subject ID, email, auth time)` | `(subject ID, issuer, audience and expiry; email and auth time are optional)` | OpenID Connect Core §2 |
| `S/OAuthOIDC.tsx` | 187 | `Subject ID, email, auth time, issuer` | `Subject ID, issuer, audience, expiry; optional: email, auth time` | OpenID Connect Core §2 |
| Report | 126 | `but this token contains no verifiable information regarding the identity of the user who authorized the access.` | `but this token is meant for the API and does not tell the application who signed in.` | RFC 9068 §2.2 |
| Report | 132 | `relied on complex XML-like structures` | `used its own key-value message format` | OpenID Authentication 2.0 §4.1.1 |
| Report | 134 | `such as their unique subject identifier, email address, and the time of authentication.` | `such as their unique subject identifier. The issuer, the audience and the expiry are always included too. The email address and the time of authentication are optional.` | OpenID Connect Core §2 |
| `S/AIAgentAuth.tsx` | 64 | `This token cannot exceed the human user's own permissions.` | `The authorization server's policy should keep this token within the human user's own permissions.` | RFC 8693 §2.2.1 leaves this to the "policy and other criteria of the authorization server" |
| `V/AuthMethodComparison2D.tsx` | 42 | `['AiTM proxy attacks', 'MFA fatigue']` | `['AiTM proxy attacks']` | NIST SP 800-63B §3.2.5, §5.1 |
| `S/AuthenticationTypes.tsx` | 33 | `One-time codes, vulnerable to SIM-swapping and AiTM proxy tools` | `One-time codes, vulnerable to AiTM proxy tools; SMS codes also to SIM-swapping` | NIST SP 800-63B §3.1.3.3, §3.2.5 |
| Report | 75 | `One-time codes, vulnerable to SIM-swapping and AiTM proxy tools.` | `One-time codes, vulnerable to AiTM proxy tools; SMS codes also to SIM-swapping.` | the same |
| Report | 56 | `SMS text messages and Time-Based One-Time Passwords (TOTP) are vulnerable to interception via SIM-swapping, SS7 network vulnerabilities, and adversary-in-the-middle (AiTM) phishing kits that seamlessly proxy the OTP codes to the attacker in real-time.` | `SMS text messages are vulnerable to interception via SIM-swapping and SS7 network vulnerabilities. SMS codes and Time-Based One-Time Passwords (TOTP) are both vulnerable to adversary-in-the-middle (AiTM) phishing kits that seamlessly proxy the OTP codes to the attacker in real-time.` | the same |
| `S/AuthenticationTypes.tsx` | 153 | `never leaves device's secure hardware (TPM, Secure Enclave)` | `is never sent to the server. A device-bound key stays on the device; a synced passkey is synced between the user's devices` | WebAuthn Level 3 §1.2.1; NIST SP 800-63B Appendix B |
| Report | 66 | `The private key never leaves the device's secure hardware boundary (such as an Apple Secure Enclave or a Windows TPM).` | `The private key is never sent to the server. A device-bound key stays in the device's secure hardware (such as a Windows TPM); a synced passkey is synced between the user's devices.` | the same; Report, line 70 |
| `S/AuthEvolution.tsx` | 139 | `Public-key credentials bound to device hardware, unlocked via biometrics — truly unphishable.` | `Public-key credentials bound to the website they were created for, unlocked via biometrics — resistant to phishing.` | WebAuthn Level 3 §1, §1.2.1 |
| `B/RequestLifecycle.tsx` | 60 | `JWT validation (is this user authenticated?)` | `JWT validation (is this token valid, and is it meant for this API?)` | RFC 9068 §4 |

- **The two corrections that the research marked "Inferred"** now have a primary source, [NIST SP 800-63B, revision 4](https://pages.nist.gov/800-63-4/sp800-63b.html). It names a "SIM change" only for codes sent over the telephone network (§3.1.3.3). It describes "authentication fatigue" as repeated requests that the user approves (§3.1.3, §5.1), and a TOTP code is typed in, not approved. It says that codes which are typed in "SHALL NOT be considered phishing-resistant" (§3.2.5).
- **"MFA fatigue" is removed, not replaced.** The research proposed "Real-time phishing of the code", but "AiTM proxy attacks" in the same list already says that.
- **The quiz needs no correction.** No question has a wrong answer or explanation.
- **Seen, and left as it is:** `S/BFFPattern.tsx`, line 139, "neutralizing XSS token theft by design". RFC 10017 §6.1.4.2 agrees: "there are simply no tokens to be stolen". Three other sentences are in open question 3.

## Checked on 2026-12-28

All runs are simulations of the rules in the RFCs, in Node.js 26.12.1. No real authorization server was contacted, and no real browser was used.

| Check | Result |
|---|---|
| The outline, by a small simulation that shares no code with the others (`outline.mjs`) | 50 identical runs. Main: 400 in tab 1, 200 in tab 2. Own verifiers: 200 and 200, Sam gets 400. Fixed verifier: 200 and 200, Sam gets 200 and your orders |
| The research's 40 cases, 25 times each (`sim.mjs`), run again | The log and all messages are identical to the research's. Cases 34, 35, 37 and 38 are this scenario |
| All 20 beats with the values below (`model.mjs`) | 200 identical runs. It produced the snapshots in this file |
| This file (`check.mjs`) | It reads the entries in the tables below, replays them with code of its own, and compares every snapshot, answer and time. It also checks the word and shape limits, the focus keys, each hash, the quiz and every quoted text in "Prerequisites". More than 1,600 checks, and none failed |
| The drawing (`layout.mjs`) | See "The view on desktop and on a phone" |

### What the simulation decides, and the RFCs do not

These are **choices for this scenario**, not facts about every server:

| Choice | What the RFCs say |
|---|---|
| A code is valid for 10 minutes. Sam uses it within that time | At most 10 minutes is recommended (RFC 6749 §4.1.2) |
| A failed attempt does not use up the code. It stays "not used" | Nothing found |
| The server does not notice that the challenge is always the same | Servers "are encouraged to make a reasonable effort" to detect it (RFC 9700 §2.1.1). They do not have to |
| The app keeps the access token only in the tab's memory, so a reload loses it | Left to the app |
| The app deletes a verifier when it uses it | Left to the app |
| The page stops with a script error, and the error log records its address with the code | Authored. RFC 9700 §3 (A3) names addresses that are "stored/logged" as a way for codes to leak |

Two more points are avoided. Sam **sends a made-up verifier**, because the RFCs do not say which error a *missing* verifier gives. No code is sent twice, because what happens to the first token then depends on the server.

### Where is `state`?

**In `main` and on the path `fixed`, the app does not send `state`.** It relies on PKCE alone against CSRF. RFC 9700 §2.1 allows this if the app has made sure that the server supports PKCE, and this server does. The sentence stands here and in the text below the scenario, not in a caption.

This matters for the bug. If the app kept a `state` in the same single place, tab 1 would find the wrong `state` when it comes back. A correct app stops there, so beat 7 would never happen (research, case 35). The user would still see a failed login, but not `invalid_grant`.

**On the path `per-login`, `state` appears** as the id of a login. The app creates it, stores the verifier under it, and sends it along. The server sends it back unchanged.

## What is simplified

- **Requests show only the values that matter here.** `response_type`, `client_id`, `redirect_uri`, `scope`, `grant_type` and `token_type` are left out. None of them is secret, so Sam can send them too.
- **Signing in is one click.** The sign-in page, the password and the consent are not shown.
- `shop.example` and `auth.example` are made-up addresses. The drawing leaves out `https://`.
- The access token is a random string. The API's check is one step.
- Only the codes of the current path are drawn. The fixes are tested at 14:00, so the code from `main` has expired.

## Cast

| id | Name tag | Role | Their region |
|---|---|---|---|
| `you` | You | developer | your browser: two tabs, their shared `localStorage`, and the app's JavaScript |
| `auth` | Authorization server | server | its codes, each with a challenge, and its last check |
| `api` | Orders API | server | its last answer |
| `sam` | Sam | teammate | the error log, and the last answer to a request from Sam's terminal |

You are the developer of the shop app. Sam works with you and tests with your OK, on your own test account. No person is drawn.

## The values

Fixed and always the same, so the page never calculates a random value. A script made them: each challenge **is** the hash of its verifier, as RFC 7636 §4.2 says. The first pair is the example in RFC 7636, Appendix B, which the PKCE section shows too. All short forms are different, also without regard to upper and lower case.

| Short | Kind | Full value | Used on |
|---|---|---|---|
| `dBjf…` | verifier | `dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk` | main, tab 1 (from RFC 7636, Appendix B) |
| `E9Me…` | challenge | `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM` | hash of `dBjf…` |
| `4FSH…` | verifier | `4FSHRk9Qh-Z5tW0n2z12OlhU7QYyoEqD1nm5ZIfu4Vw` | main, tab 2 |
| `mreF…` | challenge | `mreF92S8uIrXCsB0UAE_eIGYHGEf4SxNjk3p1GZU9zM` | hash of `4FSH…` |
| `c6LX…` | code | `c6LXyG6h31nfFQQ6FRo-Xw` | main, tab 1 |
| `B2Cx…` | state | `B2Cxk14p2735xqd3kyoa-A` | per-login, tab 1 |
| `42yZ…` | verifier | `42yZIqbYUyJVoK-iPO1cq6sdhfXb3h270qjQfrBxIIA` | per-login, tab 1 |
| `ZUb8…` | challenge | `ZUb8JV84C9M2gqrB-EpFAeHmZIMWMfULOcFvL9Ul5Aw` | hash of `42yZ…` |
| `Lpt8…` | state | `Lpt8FwiZSN218IEtZY3b9g` | per-login, tab 2 |
| `Zjp3…` | verifier | `Zjp3n0hE_nYkwTq2Z3usdkVyjSWAtoFzO1REDXmMr8s` | per-login, tab 2 |
| `NW2z…` | challenge | `NW2zwy4Osnr51b_BbEKPnqeHBoGEs0xCe-YnyWTEx2E` | hash of `Zjp3…` |
| `S76k…` | code | `S76kIMIFneTN2oM71REi7g` | per-login, tab 1 |
| `AjX4…` | code | `AjX4DltD1T4k0_HW4FN6IQ` | per-login, tab 2 |
| `pK8U…` | access token | `pK8UwCojzjU5XL0otuPNyzqo_qwtmvwMv8ef28Fuppg` | per-login, tab 1 |
| `Fz8R…` | access token | `Fz8RFy9BTLSM_zclcWptJFy2_4uRi-7EehirLXDBCAc` | per-login, tab 2 |
| `Htn6…` | state | `Htn67VGdvfJt649FQqGctA` | per-login, the login that stops |
| `xj2K…` | verifier | `xj2K6LJVU8FdkjxHmqT8Qk_MulXDdH09g_hTHEPUgAo` | per-login, the login that stops |
| `6cPK…` | challenge | `6cPK2DLsgVJcT8dhheJ35v5dw16CMPsO_VrHuUEfqyg` | hash of `xj2K…` |
| `4MxV…` | code | `4MxVx8WFIEDXSIc_NaTHKw` | per-login, in the error log |
| `xdR3…` | verifier | `xdR33yk14DCsO0TiSvx9ck4kpht3YFFNQqtY1dzrmi8` | per-login, made up by Sam |
| `N5jm…` | challenge | `N5jmxGEYRpqaQr8iZgxRs-OOyEDguHYQ-7yMfYnm1MA` | hash of `xdR3…` |
| `7YjG…` | verifier | `7YjGx2Vp_JTh-T_qa4n8k8pMCTKBG2Y-FpEp2ldeQ-U` | fixed, in the app's JavaScript |
| `n6Sv…` | challenge | `n6SvPFQ1ch1hHYVIMCXuCFr55rhLKYoSaKv3SL0ID38` | hash of `7YjG…` |
| `th3E…` | code | `th3EXI2CMVscgef1W0gczw` | fixed, tab 1 |
| `rf9Y…` | code | `rf9Y5vvukNNwW7f2eOwi2A` | fixed, tab 2 |
| `7mkH…` | access token | `7mkHb0hrubCsqdMNYCKmYnTgdujEEj6utqQ-I_9ahgk` | fixed, tab 1 |
| `bYm7…` | access token | `bYm7sPuj8WjlzAkp_2OTQIXgtBEH4lrDM48ohpWgk84` | fixed, tab 2 |
| `T4ns…` | code | `T4nsVmB63dsKRQStsSSGTg` | fixed, in the error log |
| `Jf8K…` | access token | `Jf8KRD4FkYL4Zgl1ZWApahmIYxFVeKxQAzSy-80pCOE` | fixed, given to Sam |

## Regions and entities

**A tab** has six lines, always in the same place:

| Line | Example |
|---|---|
| Name, and its part in the current request | `Tab 1 sends`, `Tab 1 receives` |
| Status | `at the sign-in page` |
| Address | `auth.example/authorize` |
| Up to two values in the address | `challenge E9Me…`, `state B2Cx…` |
| Access token | `token: none` |

| Status | Meaning |
|---|---|
| `signed out` | Nothing has been started |
| `signing in` | "Sign in" was clicked, and the tab has not left the app yet |
| `at the sign-in page` | The tab shows the authorization server's page |
| `back in the app` | The server has sent the tab back with a code |
| `signed in` | The tab has an access token |
| `sign-in failed` | The server has refused the code |
| `stopped by an error` | A script error stopped the page before it used its code |

- **localStorage** has one heading, `localStorage, both tabs`, and up to two entries: `verifier: 4FSH…` in `main`, `B2Cx…: verifier 42yZ…` on `per-login`. When an entry is overwritten, that beat also shows `was dBjf…, overwritten`. An empty storage says `empty`.
- **App's JavaScript** says `no verifier`, or `verifier: 7YjG…` on the path `fixed`.
- **The authorization server** has a list of up to three codes, each with its challenge and `used` or `not used`. Below it is the last check, only when the drawn request is a token request with an answer: `hash of 4FSH… is mreF…` and `stored E9Me…: no match`. This is calculated from the request and the list, never written by hand.
- **The orders API** has its last answer, who got it, and the token.
- **Sam** has the error log (`no crash yet`, or the address with its values), the last answer and a token.
- **The current request** is a band between the browser and the others:

| Line | Example |
|---|---|
| From and to | `Tab 1 → Authorization server` |
| How | `through the address bar`, `sent by the page` or `sent from Sam's terminal` |
| Request | `POST /token` |
| Values, on one or two lines | `code=c6LX…  code_verifier=4FSH…` |
| Answer | `answer: 400 invalid_grant`, or `no answer yet` |

A beat without a request says `No request`. If a beat has several requests, the drawing shows the one that the caption is about. The transcript has all of them.

### Types

For `src/features/auth/utils/theLoginThatFailsInTheFirstTabScenario.ts`. The shared snapshot (stacks, heaps, queues) does not fit.

```ts
export type ShotId = 'overview' | 'browser' | 'login' | 'api' | 'sam';
export type CastId = 'you' | 'auth' | 'api' | 'sam';
export type TabId = 'tab1' | 'tab2';
export type PlaceId = TabId | 'auth' | 'api' | 'sam';

export type ValueKind = 'verifier' | 'challenge' | 'state' | 'code' | 'access token';
/** Every value once, from the table in the spec. Snapshots hold ids, never strings. */
export const VALUES = { /* v1: { kind: 'verifier', full: 'dBjf...' }, ... */ } as const;
export type ValueId = keyof typeof VALUES;

export interface Param { name: string; value: ValueId }

export interface TabState {
  status:
    | 'signed out' | 'signing in' | 'at the sign-in page' | 'back in the app'
    | 'signed in' | 'sign-in failed' | 'stopped by an error';
  page: 'home' | 'orders' | 'callback' | 'authorize';
  /** The values in its address. */
  params: Param[];
  token?: ValueId;
}

export interface StoredVerifier {
  /** The fixed name `verifier`, or the login's `state`. */
  key: 'verifier' | ValueId;
  verifier: ValueId;
  /** Only on the beat that overwrites it. */
  overwrote?: ValueId;
}

export interface IssuedCode { code: ValueId; challenge: ValueId; used: boolean }

export interface CurrentRequest {
  from: PlaceId;
  to: PlaceId;
  via: 'address-bar' | 'page' | 'terminal';
  line: 'GET /authorize' | 'redirect to /callback' | 'POST /token' | 'GET /orders' | 'crash report';
  params: Param[];
  answer?: 'the sign-in page' | '400 invalid_grant' | '200, your orders' | { token: ValueId };
}

export interface LoginSnapshot {
  tabs: Record<TabId, TabState>;
  storage: StoredVerifier[];
  /** The verifier in the app's JavaScript. Only on the path `fixed`. */
  appVerifier?: ValueId;
  codes: IssuedCode[];
  api?: { to: PlaceId; token: ValueId };
  sam: {
    log?: Param[];
    answer?: '400 invalid_grant' | '200, access token' | '200, your orders';
    token?: ValueId;
  };
  request?: CurrentRequest;
}

/** One entry of the transcript. */
export interface LoginEntry { actor: CastId; command?: string; action?: string; output?: string }

export interface ScenarioBeat extends LoginSnapshot {
  // id, title, caption, shot, focus, actor, time, choice?, outcome?
  entries: LoginEntry[];
}
```

`code_challenge_method=S256` and the word `address` in the crash report are constant, so the view writes them. They are not in `params`.

**Focus keys:** `tab1.status`, `tab1.address`, `tab1.token`, the same for `tab2`, and `storage`, `app.verifier`, `request`, `auth.codes`, `auth.check`, `api.answer`, `sam.log`, `sam.answer`, `sam.token`.

## Shots

| Shot | Must keep in frame |
|---|---|
| overview | every region |
| browser | both tabs, localStorage and the app's JavaScript |
| login | the browser, the current request and the authorization server |
| api | the current request and the orders API |
| sam | the browser, the current request, the authorization server and Sam |

In 2D everything always shows, so a shot only decides which regions get the heavier outline.

## Paths

```
main (9) ──► choice "How should the app keep the verifier?"
   ├─► per-login (6) ──► ending: both tabs work, the leaked code is useless
   └─► fixed     (5) ──► ending: both tabs work, the leaked code works too
```

20 beats. **It fits ADR 0003:** 1 choice point of at most 2, `main` needs 5 to 10 beats, the other paths 3 to 6, and 24 are allowed in total. The paths never rejoin.

Each beat is the state **after** its last entry. In an entry, `→` stands before the output. The backticks in captions, options and outcomes stay in the model, because the shared shell draws them as code. The entries have no backticks in the model. The clock times are part of the story.

### main (9 beats)

| # | id | Time | Actor | Shot | What happens (the transcript's entries) | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `bug-report` | Mon 09:10 | You | overview | You: *Read the bug report and opened the app in two tabs* | `tab1.status`, `tab2.status`, `storage` | Sign-in sometimes fails | A bug report says that signing in to your shop app sometimes fails with the error `invalid_grant`. The app runs in the browser and has no secret of its own. It uses PKCE: a new secret, the verifier, for every login. You open the app in two tabs and try it with your own test account. |
| 2 | `first-verifier` | Mon 09:12 | You | browser | You: *Clicked "Sign in" in tab 1* → `Stored in localStorage: verifier = dBjf…` | `tab1.status`, `storage` | Tab 1 stores a verifier | In tab 1 you click "Sign in". The app creates a random verifier, `dBjf…`, and stores it in `localStorage` under the name `verifier`. It has to store it, because the tab is about to leave the app. From the verifier it calculates the challenge: the SHA-256 hash, written as base64url. |
| 3 | `first-challenge` | Mon 09:12 | You | login | You: `Tab 1: GET /authorize code_challenge=E9Me… code_challenge_method=S256` → `The sign-in page` | `request`, `tab1.address` | Tab 1 sends the challenge | Tab 1 goes to the authorization server. The address contains the challenge, `E9Me…`, but not the verifier. It does not matter if somebody sees the challenge, because it cannot be used without the verifier. The verifier stays in the browser. |
| 4 | `second-verifier` | Mon 09:13 | You | browser | You: *Clicked "Sign in" in tab 2* → `Stored in localStorage: verifier = 4FSH…` | `tab2.status`, `storage` | Tab 2 overwrites the verifier | Before you sign in, you click "Sign in" in tab 2 too. The app creates a new verifier, `4FSH…`, and stores it under the same name. Both tabs share `localStorage`, and there is only one place for a verifier. So `dBjf…` is gone. Nothing reports an error. |
| 5 | `second-challenge` | Mon 09:13 | You | login | You: `Tab 2: GET /authorize code_challenge=mreF… code_challenge_method=S256` → `The sign-in page` | `request`, `tab2.address`, `storage` | Tab 2 sends its own challenge | Tab 2 goes to the authorization server with its own challenge, `mreF…`. Now two logins are open at the same time, one in each tab. The browser has only one verifier, and it belongs to tab 2. |
| 6 | `first-code` | Mon 09:14 | Authorization server | login | You: *Signed in in tab 1*<br>Authorization server: `Redirect tab 1 to /callback code=c6LX…` | `auth.codes`, `request`, `tab1.address` | Tab 1 gets a code | You go back to tab 1 and sign in. The server creates a code, `c6LX…`, and keeps the challenge of this login with it: `E9Me…`. Then it sends tab 1 back to the app, with the code in the address. The code is not a token yet. The app has to exchange it. |
| 7 | `wrong-verifier` | Mon 09:14 | You | login | You: `Tab 1: POST /token code=c6LX… code_verifier=4FSH…` | `request`, `storage` | Tab 1 sends the wrong verifier | The page in tab 1 wants to exchange its code for an access token. It reads the verifier from `localStorage` and finds `4FSH…`, the one from tab 2. So it sends the code of its own login together with the verifier of the other login. |
| 8 | `no-match` | Mon 09:14 | Authorization server | login | Authorization server: *Answered tab 1* → `400 invalid_grant` | `auth.check`, `auth.codes`, `tab1.status` | The server refuses the code | The server hashes `4FSH…` and gets `mreF…`. With this code it has stored `E9Me…`. The two are different, so it answers `400` with `invalid_grant`, and tab 1 gets no token. This error can have other causes too, such as an expired code. The error alone does not explain the bug. |
| 9 | `server-was-right` | Mon 09:20 | You | overview | You: *Found the reason: one place for all verifiers* | `storage`, `auth.codes`, `tab1.status` | The server was right | PKCE did its job: the verifier did not belong to this code. The mistake is in the app, which has one place for the verifiers of all logins. If you finish the login in tab 2 now, it works, because its verifier is still there. So the bug appears only when two logins overlap. |

Choice point at beat 9: "How should the app keep the verifier?"

- "One verifier for each login, stored under that login's own id" → path `per-login`
- "One fixed verifier for all logins, built into the app" → path `fixed`

Both options stop the error. The second one is a real temptation, because it is less work and every login succeeds. Neither label says what it costs.

### per-login (6 beats)

| # | id | Time | Actor | Shot | What happens (the transcript's entries) | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `own-verifiers` | Mon 14:00 | You | browser | You: *Changed the app, emptied localStorage and reloaded both tabs*<br>You: *Clicked "Sign in" in tab 1* → `Stored in localStorage: B2Cx… = 42yZ…`<br>You: `Tab 1: GET /authorize code_challenge=ZUb8… code_challenge_method=S256 state=B2Cx…` → `The sign-in page`<br>You: *Clicked "Sign in" in tab 2* → `Stored in localStorage: Lpt8… = Zjp3…`<br>You: `Tab 2: GET /authorize code_challenge=NW2z… code_challenge_method=S256 state=Lpt8…` → `The sign-in page` | `storage`, `request` | Each login has its own verifier | You change the app and try two tabs again. Each login now gets a random id, its `state`, and the app stores the verifier under this id. Tab 2 no longer overwrites anything: there are two entries. The id goes to the server in the address, and the server will send it back unchanged. |
| 2 | `finds-its-verifier` | Mon 14:01 | You | browser | You: *Signed in in tab 1*<br>Authorization server: `Redirect tab 1 to /callback code=S76k… state=B2Cx…`<br>You: *The app in tab 1 looked up B2Cx… in localStorage* → `verifier 42yZ…` | `tab1.address`, `storage`, `request` | Tab 1 finds its own verifier | You sign in in tab 1. The server sends the tab back to the app with a code and with the id `B2Cx…`. The app looks under this id in `localStorage` and finds `42yZ…`, the verifier that tab 1 created. The entry of tab 2 is not touched. |
| 3 | `hashes-match` | Mon 14:02 | Authorization server | login | You: `Tab 1: POST /token code=S76k… code_verifier=42yZ…` → `200 access_token=pK8U…`<br>You: *Signed in in tab 2*<br>Authorization server: `Redirect tab 2 to /callback code=AjX4… state=Lpt8…`<br>You: `Tab 2: POST /token code=AjX4… code_verifier=Zjp3…` → `200 access_token=Fz8R…` | `auth.check`, `tab1.token`, `tab2.token` | The hashes match | Tab 1 sends its code with `42yZ…`. The server hashes it and gets `ZUb8…`, the challenge that it stored with this code. So it answers with an access token. Then you sign in in tab 2, and it works in the same way. The app deletes each verifier when it uses it. |
| 4 | `orders-arrive` | Mon 14:03 | Orders API | api | You: `Tab 1: GET /orders Authorization: Bearer pK8U…` → `200, your orders` | `api.answer`, `request`, `tab1.address` | The API sends your orders | Tab 1 asks the orders API for your orders and sends the access token with the request. The API checks the token and answers with the orders. It never sees the code, the verifier or the challenge. The bug is fixed: both logins have worked. |
| 5 | `code-in-the-log` | Mon 14:06 | You | sam | You: *Reloaded tab 1*<br>You: *Clicked "Sign in" in tab 1* → `Stored in localStorage: Htn6… = xj2K…`<br>You: `Tab 1: GET /authorize code_challenge=6cPK… code_challenge_method=S256 state=Htn6…` → `The sign-in page`<br>You: *Signed in in tab 1*<br>Authorization server: `Redirect tab 1 to /callback code=4MxV… state=Htn6…`<br>You: `Tab 1: POST /crash-reports address: /callback code=4MxV… state=Htn6…` | `tab1.status`, `sam.log`, `auth.codes` | A code ends up in the log | You reload tab 1 and sign in again, with a new verifier. This time a script error stops the page before it uses its code. The app reports the error to the team's error log, together with the address of the page. The code, `4MxV…`, is part of that address, and it is still unused. |
| 6 | `sam-is-refused` | Mon 14:08 | Sam | sam | Sam: `POST /token code=4MxV… code_verifier=xdR3…` → `400 invalid_grant` | `sam.answer`, `auth.check`, `storage` | Sam cannot use the code | Your teammate Sam reads the error log. With your OK, Sam tries the code on your test account. Sam does not have its verifier, so Sam sends a made-up one, `xdR3…`. The hashes do not match, and the server answers `invalid_grant`. The right verifier is only in your browser. |

Outcome (ending beat): Both tabs work, and the code from the error log was useless without its verifier. The cost is a little more work: the app also has to remove the verifiers of logins that nobody finishes.

### fixed (5 beats)

| # | id | Time | Actor | Shot | What happens (the transcript's entries) | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `same-challenge` | Mon 14:00 | You | browser | You: *Changed the app, emptied localStorage and reloaded both tabs*<br>You: *Clicked "Sign in" in tab 1*<br>You: `Tab 1: GET /authorize code_challenge=n6Sv… code_challenge_method=S256` → `The sign-in page`<br>You: *Clicked "Sign in" in tab 2*<br>You: `Tab 2: GET /authorize code_challenge=n6Sv… code_challenge_method=S256` → `The sign-in page` | `app.verifier`, `tab1.address`, `tab2.address` | Both tabs send the same challenge | You change the app and try two tabs again. The verifier, `7YjG…`, is now part of the app's JavaScript and is the same for every login. The app stores nothing, so nothing can be overwritten. Both tabs send the same challenge, `n6Sv…`. This server does not notice that. |
| 2 | `both-logins-work` | Mon 14:02 | Authorization server | login | You: *Signed in in tab 1*<br>Authorization server: `Redirect tab 1 to /callback code=th3E…`<br>You: `Tab 1: POST /token code=th3E… code_verifier=7YjG…` → `200 access_token=7mkH…`<br>You: *Signed in in tab 2*<br>Authorization server: `Redirect tab 2 to /callback code=rf9Y…`<br>You: `Tab 2: POST /token code=rf9Y… code_verifier=7YjG…` → `200 access_token=bYm7…` | `auth.codes`, `tab1.token`, `tab2.token` | Both logins work | You sign in in both tabs. Each tab sends its own code with the same verifier, `7YjG…`. The server hashes it and gets `n6Sv…` both times. That is the challenge stored with both codes, so each tab gets an access token. The bug seems to be fixed. |
| 3 | `same-crash` | Mon 14:06 | You | sam | You: *Reloaded tab 1*<br>You: *Clicked "Sign in" in tab 1*<br>You: `Tab 1: GET /authorize code_challenge=n6Sv… code_challenge_method=S256` → `The sign-in page`<br>You: *Signed in in tab 1*<br>Authorization server: `Redirect tab 1 to /callback code=T4ns…`<br>You: `Tab 1: POST /crash-reports address: /callback code=T4ns…` | `tab1.status`, `sam.log`, `auth.codes` | A code ends up in the log | You reload tab 1 and sign in again. This time a script error stops the page before it uses its code. The app reports the error to the team's error log, together with the address of the page. The code, `T4ns…`, is part of that address, and it is still unused. |
| 4 | `sam-gets-a-token` | Mon 14:08 | Sam | sam | Sam: `POST /token code=T4ns… code_verifier=7YjG…` → `200 access_token=Jf8K…` | `app.verifier`, `request`, `sam.token` | Sam gets an access token | Your teammate Sam reads the error log and, with your OK, tries the code on your test account. Every visitor gets the app's JavaScript, so Sam can read the verifier there. Sam sends `7YjG…` with the code. The hashes match, and the server answers with an access token. |
| 5 | `sam-sees-your-orders` | Mon 14:09 | Orders API | api | Sam: `GET /orders Authorization: Bearer Jf8K…` → `200, your orders` | `api.answer`, `sam.answer`, `request` | Sam sees your orders | Sam sends this token to the orders API, and the API answers with your orders. It cannot tell that the token was given to Sam and not to your browser. For the server and the API everything was right: the code, the verifier and the token. |

Outcome (ending beat): The bug is gone, but PKCE no longer protects a leaked code: everyone can read the fixed verifier in the app and use it to exchange that code. A verifier has to be new for every login.

### Beats that need an exact state

- **`wrong-verifier`** and **`no-match`** are one request. On the first beat it has no answer yet, and the server shows no check. On the second it has both.
- **`server-was-right`** has no request. The storage, the code's challenge and the failed tab still show the reason. Tab 2 is still at the sign-in page. The caption says that tab 2 would work, and the simulation confirms it: 200.
- **`hashes-match`** has token requests from both tabs. The drawing shows tab 1's, the caption's subject, and the state after both. So both codes are used and `localStorage` is empty.
- **`both-logins-work`** shows tab 2's request, which is also the last one.
- **`code-in-the-log`** leaves one entry in `localStorage`, because the login was never finished. The error log has the `state` too. That does not help Sam, because the verifier is in your browser.
- **`sam-is-refused`**: the code stays "not used", which is a choice of this scenario.

### Full snapshots

Generated by the simulation. First the browser:

| Beat | Tab 1 | Tab 2 | localStorage | App's JavaScript |
|---|---|---|---|---|
| main 1 | signed out; shop.example/; token none | signed out; shop.example/; token none | empty | no verifier |
| main 2 | signing in; shop.example/; token none | signed out; shop.example/; token none | verifier: dBjf… | no verifier |
| main 3 | at the sign-in page; auth.example/authorize, challenge E9Me…; token none | signed out; shop.example/; token none | verifier: dBjf… | no verifier |
| main 4 | at the sign-in page; auth.example/authorize, challenge E9Me…; token none | signing in; shop.example/; token none | verifier: 4FSH… (was dBjf…) | no verifier |
| main 5 | at the sign-in page; auth.example/authorize, challenge E9Me…; token none | at the sign-in page; auth.example/authorize, challenge mreF…; token none | verifier: 4FSH… | no verifier |
| main 6 | back in the app; shop.example/callback, code c6LX…; token none | at the sign-in page; auth.example/authorize, challenge mreF…; token none | verifier: 4FSH… | no verifier |
| main 7 | back in the app; shop.example/callback, code c6LX…; token none | at the sign-in page; auth.example/authorize, challenge mreF…; token none | verifier: 4FSH… | no verifier |
| main 8 | sign-in failed; shop.example/callback, code c6LX…; token none | at the sign-in page; auth.example/authorize, challenge mreF…; token none | verifier: 4FSH… | no verifier |
| main 9 | sign-in failed; shop.example/callback, code c6LX…; token none | at the sign-in page; auth.example/authorize, challenge mreF…; token none | verifier: 4FSH… | no verifier |
| per-login 1 | at the sign-in page; auth.example/authorize, challenge ZUb8…, state B2Cx…; token none | at the sign-in page; auth.example/authorize, challenge NW2z…, state Lpt8…; token none | B2Cx…: 42yZ…, Lpt8…: Zjp3… | no verifier |
| per-login 2 | back in the app; shop.example/callback, code S76k…, state B2Cx…; token none | at the sign-in page; auth.example/authorize, challenge NW2z…, state Lpt8…; token none | B2Cx…: 42yZ…, Lpt8…: Zjp3… | no verifier |
| per-login 3 | signed in; shop.example/; token pK8U… | signed in; shop.example/; token Fz8R… | empty | no verifier |
| per-login 4 | signed in; shop.example/orders; token pK8U… | signed in; shop.example/; token Fz8R… | empty | no verifier |
| per-login 5 | stopped by an error; shop.example/callback, code 4MxV…, state Htn6…; token none | signed in; shop.example/; token Fz8R… | Htn6…: xj2K… | no verifier |
| per-login 6 | stopped by an error; shop.example/callback, code 4MxV…, state Htn6…; token none | signed in; shop.example/; token Fz8R… | Htn6…: xj2K… | no verifier |
| fixed 1 | at the sign-in page; auth.example/authorize, challenge n6Sv…; token none | at the sign-in page; auth.example/authorize, challenge n6Sv…; token none | empty | verifier 7YjG… |
| fixed 2 | signed in; shop.example/; token 7mkH… | signed in; shop.example/; token bYm7… | empty | verifier 7YjG… |
| fixed 3 | stopped by an error; shop.example/callback, code T4ns…; token none | signed in; shop.example/; token bYm7… | empty | verifier 7YjG… |
| fixed 4 | stopped by an error; shop.example/callback, code T4ns…; token none | signed in; shop.example/; token bYm7… | empty | verifier 7YjG… |
| fixed 5 | stopped by an error; shop.example/callback, code T4ns…; token none | signed in; shop.example/; token bYm7… | empty | verifier 7YjG… |

The servers and Sam:

| Beat | Server: code, challenge, state | Orders API: last answer | Sam: error log | Sam: last answer; token |
|---|---|---|---|---|
| main 1 | no codes | none yet | no crash yet | none yet; token none |
| main 2 | no codes | none yet | no crash yet | none yet; token none |
| main 3 | no codes | none yet | no crash yet | none yet; token none |
| main 4 | no codes | none yet | no crash yet | none yet; token none |
| main 5 | no codes | none yet | no crash yet | none yet; token none |
| main 6 | c6LX…, E9Me…, not used | none yet | no crash yet | none yet; token none |
| main 7 | c6LX…, E9Me…, not used | none yet | no crash yet | none yet; token none |
| main 8 | c6LX…, E9Me…, not used | none yet | no crash yet | none yet; token none |
| main 9 | c6LX…, E9Me…, not used | none yet | no crash yet | none yet; token none |
| per-login 1 | no codes | none yet | no crash yet | none yet; token none |
| per-login 2 | S76k…, ZUb8…, not used | none yet | no crash yet | none yet; token none |
| per-login 3 | S76k…, ZUb8…, used<br>AjX4…, NW2z…, used | none yet | no crash yet | none yet; token none |
| per-login 4 | S76k…, ZUb8…, used<br>AjX4…, NW2z…, used | 200, your orders, to Tab 1, token pK8U… | no crash yet | none yet; token none |
| per-login 5 | S76k…, ZUb8…, used<br>AjX4…, NW2z…, used<br>4MxV…, 6cPK…, not used | 200, your orders, to Tab 1, token pK8U… | /callback, code 4MxV…, state Htn6… | none yet; token none |
| per-login 6 | S76k…, ZUb8…, used<br>AjX4…, NW2z…, used<br>4MxV…, 6cPK…, not used | 200, your orders, to Tab 1, token pK8U… | /callback, code 4MxV…, state Htn6… | 400 invalid_grant; token none |
| fixed 1 | no codes | none yet | no crash yet | none yet; token none |
| fixed 2 | th3E…, n6Sv…, used<br>rf9Y…, n6Sv…, used | none yet | no crash yet | none yet; token none |
| fixed 3 | th3E…, n6Sv…, used<br>rf9Y…, n6Sv…, used<br>T4ns…, n6Sv…, not used | none yet | /callback, code T4ns… | none yet; token none |
| fixed 4 | th3E…, n6Sv…, used<br>rf9Y…, n6Sv…, used<br>T4ns…, n6Sv…, used | none yet | /callback, code T4ns… | 200, access token; token Jf8K… |
| fixed 5 | th3E…, n6Sv…, used<br>rf9Y…, n6Sv…, used<br>T4ns…, n6Sv…, used | 200, your orders, to Sam, token Jf8K… | /callback, code T4ns… | 200, your orders; token Jf8K… |

The current request:

| Beat | From → to | How | Request and values | Answer | Server's check |
|---|---|---|---|---|---|
| main 1 | no request | - | - | - | - |
| main 2 | no request | - | - | - | - |
| main 3 | Tab 1 → Authorization server | through the address bar | GET /authorize: code_challenge=E9Me…, code_challenge_method=S256 | the sign-in page | - |
| main 4 | no request | - | - | - | - |
| main 5 | Tab 2 → Authorization server | through the address bar | GET /authorize: code_challenge=mreF…, code_challenge_method=S256 | the sign-in page | - |
| main 6 | Authorization server → Tab 1 | through the address bar | redirect to /callback: code=c6LX… | - | - |
| main 7 | Tab 1 → Authorization server | sent by the page | POST /token: code=c6LX…, code_verifier=4FSH… | no answer yet | - |
| main 8 | Tab 1 → Authorization server | sent by the page | POST /token: code=c6LX…, code_verifier=4FSH… | 400 invalid_grant | hash of 4FSH… is mreF…, stored E9Me…: no match |
| main 9 | no request | - | - | - | - |
| per-login 1 | Tab 2 → Authorization server | through the address bar | GET /authorize: code_challenge=NW2z…, code_challenge_method=S256, state=Lpt8… | the sign-in page | - |
| per-login 2 | Authorization server → Tab 1 | through the address bar | redirect to /callback: code=S76k…, state=B2Cx… | - | - |
| per-login 3 | Tab 1 → Authorization server | sent by the page | POST /token: code=S76k…, code_verifier=42yZ… | 200 access_token=pK8U… | hash of 42yZ… is ZUb8…, stored ZUb8…: match |
| per-login 4 | Tab 1 → Orders API | sent by the page | GET /orders: Authorization: Bearer pK8U… | 200, your orders | - |
| per-login 5 | Tab 1 → Sam | sent by the page | crash report: address: /callback, code=4MxV…, state=Htn6… | - | - |
| per-login 6 | Sam → Authorization server | sent from Sam's terminal | POST /token: code=4MxV…, code_verifier=xdR3… | 400 invalid_grant | hash of xdR3… is N5jm…, stored 6cPK…: no match |
| fixed 1 | Tab 2 → Authorization server | through the address bar | GET /authorize: code_challenge=n6Sv…, code_challenge_method=S256 | the sign-in page | - |
| fixed 2 | Tab 2 → Authorization server | sent by the page | POST /token: code=rf9Y…, code_verifier=7YjG… | 200 access_token=bYm7… | hash of 7YjG… is n6Sv…, stored n6Sv…: match |
| fixed 3 | Tab 1 → Sam | sent by the page | crash report: address: /callback, code=T4ns… | - | - |
| fixed 4 | Sam → Authorization server | sent from Sam's terminal | POST /token: code=T4ns…, code_verifier=7YjG… | 200 access_token=Jf8K… | hash of 7YjG… is n6Sv…, stored n6Sv…: match |
| fixed 5 | Sam → Orders API | sent from Sam's terminal | GET /orders: Authorization: Bearer Jf8K… | 200, your orders | - |

### The transcript

- **49 entries**, in the column "What happens". Each becomes one `TranscriptEntry` with the time of its beat and its own actor.
- **No `$`.** These are HTTP requests, not shell commands, so the section passes `prompt=""`. The shell then prints nothing before a command.
- **Tab 1 or tab 2** stands at the start of each request from your browser, because both tabs belong to "You".
- **Long values must not make the panel scroll sideways.** The shell breaks long words in the output, but not in a command. So every value is in its short form, and a space stands between the values instead of `&`. The longest word is `code_challenge_method=S256`, 26 characters. The narrowest panel is at a page width of 1024px, with two columns: about 34 characters, or 32 beside a scrollbar. The shell needs no change.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| main#4 `second-verifier` | "Each tab has its own data" | `canFinish(beat, 'tab1')` is true on `first-challenge` and false here, although tab 1 has not changed |
| main#8 `no-match` | "`invalid_grant` means that the code is bad or the server is wrong" | `getCheck(beat).match` is false, and the code is unused and stored with tab 1's own challenge |
| per-login#6 `sam-is-refused` | "Whoever has the code can sign in" | Sam's code equals the unused code in the list, and `getCheck(beat).match` is false. Neither the log nor Sam's region has its verifier |
| fixed#4 `sam-gets-a-token` | "Every login works, so PKCE protects us" | `getCheck(beat).match` is true for Sam's request, as it was for both tabs on `both-logins-work` |

Helpers, all pure:

- `short(id)`: the first four characters and `…`.
- `challengeOf(verifier)`: the challenge of a verifier, looked up in `VALUES`. The page calculates no hash. The test does.
- `verifierFor(beat, tab)`: the verifier that the app would send for this tab now, or nothing.
- `canFinish(beat, tab)`: `challengeOf(verifierFor(beat, tab))` equals the challenge of this tab's login, from its address or from its code.
- `getCheck(beat)`: the calculated and the stored challenge, and whether they match. Nothing if the drawn request is not an answered token request.
- `replay(entries)`: the simulation. It takes the entries in order and returns the snapshot.
- `routeFor(picks)`, `getTranscript(route, index)` and `isFocused(beat, key)`, as in the Git scenario. Here `getTranscript` returns one entry for each of a beat's `entries`.

## What the tests must prove

**Shape:** three paths with 9, 6 and 5 beats; unique ids; one choice, on the last beat of `main`; both options lead to an existing path whose `from` points back; both endings have an outcome. Titles have at most 8 words, captions at most 60.

**Values:** every challenge is `BASE64URL(SHA-256(verifier))` of its verifier, calculated in the test. Verifiers have 43 characters from the allowed set. All short forms are different.

**For both routes:**

1. `time` never goes backwards, every `actor` is in the cast, and every focus key exists on its beat.
2. **The written snapshots equal `replay(entries)`** on every beat. A fix starts with new tabs, an empty storage and an empty list of codes.
3. A code never changes its challenge and never goes from used to not used. The codes keep their order.
4. Every token request gets the answer that the comparison demands: a token if the hashes match, `400 invalid_grant` if not.
5. The verifier is never in a request that goes through the address bar, and never in an address or in the error log.
6. The API's region never has a code, a verifier or a challenge.
7. `main` and `fixed` have no `state`. On `per-login`, every `state` that comes back equals the one that was sent.
8. No verifier of `main` appears on another path. On `per-login`, all verifiers are different. On `fixed`, all challenges are equal.
9. No command has a word of more than 30 characters.

Plus one test for each aha beat.

**The page:** `?section=Visualization&scenario=the-login-that-fails-in-the-first-tab` opens the scenario, an unknown id shows the gallery, the default tab is "BFF Pattern", and there is no tab "PKCE Auth Flow". The link in the PKCE section has this address. On a phone, the section uses `STORY_PHONE_BLEED`.

## The view on desktop and on a phone

A new view, `TheLoginThatFailsInTheFirstTab2D.tsx`, with its positions in `theLoginThatFailsInTheFirstTabGeometry.ts`.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 372 | 410 × 538 |
| Tab 1, tab 2 | 186 × 108 each, top left and top middle | 194 × 108 each, on top, side by side |
| localStorage and the app's JavaScript | 186 × 108, one box, top right | 194 × 60 each, side by side, below the tabs |
| Current request | 574 × 108, in the middle | 396 × 108, in the middle |
| Authorization server | 230 × 124, bottom left | 396 × 92, below the request, with the check on the right |
| Orders API | 158 × 124, bottom middle | 194 × 124, bottom left |
| Sam | 170 × 124, bottom right | 194 × 124, bottom right |

- Boxes are 8 units apart. A line is 16 units high, and a box has a margin of 6 on each side.
- **No arrows between the boxes.** The request band names both ends, with an arrow in its first line. The two boxes say `sends` and `receives`. So nothing crosses the server on a phone.
- **Text** is 12 units, nothing smaller, in the code font. Names may be bold.

| Longest line | Characters | Needs | Has |
|---|---|---|---|
| Tab: `auth.example/authorize` | 22 | 160 | 174 desktop, 182 phone |
| Storage: `localStorage, both tabs` | 23 | 167 | the same |
| Request: `code_challenge=E9Me…  code_challenge_method=S256` | 48 | 348 | 562 desktop, 384 phone |
| Server: `Authorization server receives` | 29 | 210 | 218 desktop, 214 phone |
| Server's check: `hash of 4FSH… is mreF…` | 22 | 160 | 218 desktop, 170 phone |
| API: `Orders API receives` | 19 | 138 | 146 desktop, 182 phone |
| Sam: `answer: invalid_grant` | 21 | 152 | 158 desktop, 182 phone |

A character counts as 7.23 units. The server's heading on a phone has only 4 units to spare, and Sam's answer on a desktop has 6. Check these first in a browser. If they do not fit, change the width of the boxes, not the text.

**Checked by calculation**, from the generated snapshots: 20 drawings and both layouts, 1224 lines of text in total. No line is too long, no box overlaps another, and nothing leaves the drawing.

**Label size**, with the formulas in `storyLayout.ts`, a border of 1px on each side, no fixed height, and a viewer at most 880px wide, as in Ship a Feature. These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing |
|---|---|---|---|
| 360 | phone | 10.0px | 342 × 449px |
| **375** | phone | **10.4px** | 357 × 468px |
| 390 | phone | 10.9px | 372 × 488px |
| 640 | desktop | 10.0px | 492 × 310px |
| 681 | desktop | 10.8px | 533 × 336px |
| 745 | desktop | 12.1px | 597 × 376px |
| 1024 | desktop | 12.3px | 604 × 381px |
| 1280 | desktop | 17.5px | 860 × 542px |
| 1536 | desktop | 17.9px | 878 × 554px |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width: `sm:px-6` in `App.tsx`, `sm:p-6` in `AuthPage.tsx`, and the scenario's own padding and border.

Requirements:

1. 12-unit labels are at least 10px at every width in the table.
2. The `viewBox` is the same on all 20 beats, and no box moves. Codes and storage entries keep their line.
3. On a phone, the whole drawing shows without scrolling inside it, and the page does not scroll sideways. The gallery stands outside `SectionLayout`, so `STORY_PHONE_BLEED` fits without a wrapper.
4. States differ by word and outline, not by colour alone. Contrast is at least 4.5:1, also for the name tags in the cast strip: white on `orange-700`, not on `orange-500`.
5. The option buttons stand one above the other and are at least 44px high. This is the shell's default.
6. Motion follows `useReducedMotion`. The drawing has `role="img"` and a label with both tabs' status, the stored verifiers, the current request with its answer, and Sam's last answer.

**Not measured:** text widths in a browser, how wide `…` and `→` are in each code font, and whether drawing and caption fit on one phone screen.

## The shell and the files

**The shared shell of #354 fits as it is.** I read `ScenarioShell`, `ScenarioPanels`, `useScenarioPlayback`, `StoryCaption` and `StoryControls` on `origin/refactor/scenario-shell`:

| Needed here | In the shell |
|---|---|
| One choice, two endings, "Try the other path" | Yes. "Go back to the first choice" appears only after two choices, so not here |
| Several entries on one beat, all marked as current | Yes, `TranscriptEntry[]` |
| No prompt | Yes, `prompt=""` |
| Code font in captions, options and outcomes | Yes, from backticks |
| Colour | `accent="orange"`. The only other value is `indigo`. Auth is amber with orange as its second colour, and the gallery is already orange |
| Option buttons of at least 44px | Yes, unless `compactOptions` is set |
| 2D only, full-screen button | Yes, `is3D: false` and no `headerAside` |
| Text below, only on an ending | Not in the shell. The section places it under the shell and reads `playback.atEnding` |

The `code` area of `origin/feat/frozen-page-scenario` is not needed.

Its intro line: "A scenario with one choice point. Each box shows what one party has. Long values are cut to their first four characters."

| File | |
|---|---|
| `src/features/auth/utils/theLoginThatFailsInTheFirstTabScenario.ts` and `.test.ts` | new |
| `src/features/auth/components/sections/TheLoginThatFailsInTheFirstTabScenario.tsx` and `.test.tsx` | new |
| `src/features/auth/components/visualizations/2d/TheLoginThatFailsInTheFirstTab2D.tsx` | new |
| `src/features/auth/components/visualizations/2d/theLoginThatFailsInTheFirstTabGeometry.ts` | new |
| `src/shared/components/viz/`: `ScenarioShell`, `ScenarioPanels`, `useScenarioPlayback`, `StoryCaption`, `storyLayout`, `ScenarioGallery` | reused |
| `src/shared/hooks`: `usePhoneScreen`, `useStoryViewer`, `useReducedMotion` | reused |
| `S/Visualization.tsx`, `S/PKCEFlow.tsx`, `quiz-banks/auth.quiz.json` | changed |
| `src/shared/components/viz/ScenarioGallery.tsx`, line 70 | changed only if nobody has done it yet, see below |
| `src/features/auth/components/visualizations/2d/PKCEFlow2D.tsx` | deleted |

### Order of the pull requests

1. **#354**, the shared shell. The scenarios for #264, #272 and #276 need it too.
2. **The Auth corrections.** They do not need #354. No open branch changes the Auth pages, this report, the Auth quiz or `RequestLifecycle.tsx`.
3. **This spec**, after the owner's approval.
4. **The scenario**, after 1, 2 and 3. It includes the page changes, the deletion and both quiz questions.

This scenario does not depend on #264, #272 or #276. Only two things are shared with them: the shell, which nobody changes here, and one sentence in the gallery.

## What changes on the pages

### Visualization

`S/Visualization.tsx` gets its first gallery, in the same way as the Git page:

- A list `AUTH_SCENARIOS` with one entry: `...SCENARIO`, the number of choice points counted from `SCENARIO_PATHS` (1), and the component `TheLoginThatFailsInTheFirstTabScenario`.
- `<ScenarioGallery scenarios={AUTH_SCENARIOS} />` is the first thing on the page, above `SectionLayout` with its hero. When the scenario is open, the hero and the tabs stay below it, as on the Git page.
- **The tab "PKCE Auth Flow" goes:** lines 7, 19 and 31, and `'pkce'` in line 13. `PKCEFlow2D.tsx` is deleted.
- **The new default tab is "BFF Pattern"** (line 16: `useState<VizKey>('bff')`). It is the first of the four that remain.
- The selector has four tabs, so `md:grid-cols-5` in line 63 becomes `md:grid-cols-4`.

Summary for the card: "Sign-in fails, but only when two tabs are open. Follow the codes and verifiers, find the reason, choose a fix, and see what a teammate can do with a code from the error log."

Deep link: `/auth?section=Visualization&scenario=the-login-that-fails-in-the-first-tab`

`ScenarioGallery.tsx`, line 70, says "Follow a whole workflow with a team, step by step, and choose what happens next." The approved specs for #272 and #276 change this to "Follow a whole workflow step by step, and choose what happens next." Both texts fit here. If this scenario is built first, it makes the change.

### Text below the scenario

Only on an ending (open question 1):

- The takeaway.
- "The verifier can also be kept in `sessionStorage`, which is separate for each tab, so two tabs that you open yourself do not overwrite each other's verifier."
- "In the first part and with the fixed verifier, the app sends no `state`. It relies on PKCE against forged redirects (CSRF), which is allowed if the server supports PKCE."
- "This server is an example. How long a code is valid, whether a failed attempt uses it up, and whether a constant challenge is noticed depend on the server."

### PKCE Authorization Flow

The animation with seven steps stays, with the corrections. A new card in `S/PKCEFlow.tsx`, between the animation and "PKCE Cryptographic Proof" (line 350):

- Heading: "When the Verifier Does Not Match"
- Text: "Two tabs, one place for the verifier, and the first login fails. Find out why, and choose a fix."
- Link: "Open the scenario: The login that fails in the first tab" → the deep link above, with React Router's `Link`

`Sidebar.tsx` and `moduleNavigation.ts` do not change. No Playground example, because the scenario is about requests, not about one program.

## Checked: does anything else become wrong or break?

- **Tests.** The Auth module has no tests today, and nothing in `src` outside `S/Visualization.tsx` uses `PKCEFlow2D`.
- **What the old tool had and the scenario must have:** one complete, successful login. The path `per-login` shows it, from the click to the API. The path `fixed` shows sign-in too. The old tool's "Crypto Demo" with the RFC's example pair stays in the PKCE section, as "PKCE Cryptographic Proof".
- **q12**: the order of the flow is the same here.
- **q13**: "The intercepted code can be redeemed only by a client that proves possession of the original code_verifier." Path `per-login` shows this. Path `fixed` does not contradict it: Sam does have the verifier.
- **q26**: PKCE for public clients. The shop app is one.
- **q30** refers to Visualization and asks for the comparison on the server. The page still shows it, on `no-match` and `hashes-match`.
- **q14, q15, q16** (BFF): not affected. RFC 10017 recommends a BFF for sensitive apps. The scenario does not say that a browser-only app is the best choice.
- **Links to the page.** `S/Introduction.tsx` and `S/OAuthOIDC.tsx` lead to the PKCE section, not to the removed tab. The old tab had no address of its own, so no link breaks.
- **Home** (`src/pages/Home.tsx`) says "96+" and "103+" visualizations. One tool goes and one scenario comes, so the total stays the same. It was not counted.
- **Bundle.** 2D only, so no three.js. `S/Visualization.tsx` is already loaded only when it is opened.

## Quiz

Two questions for `quiz-banks/auth.quiz.json`. The bank ends at `auth-q31`. Both are single-choice. Their references are exact labels in `moduleNavigation.ts`. Neither uses this scenario's shop or its values.

**auth-q32** (`advanced`)

- Scenario: "A single-page app for booking rooms stores its PKCE code_verifier in localStorage, always under the same key. A user starts a login in tab 1 and then another login in tab 2. The user then finishes both logins, tab 1 first."
- Prompt: "What happens?"
- Options:
  1. "Both logins work, because each tab has its own localStorage"
  2. "Tab 1 works, and tab 2 fails because the verifier has already been used"
  3. **"Tab 1 fails with invalid_grant because it sends tab 2's verifier, and tab 2 works"** (correct, index 2)
  4. "Both logins fail, because an authorization server allows only one open login"
- Explanation: "All tabs of an app share localStorage, so the login in tab 2 overwrites the verifier of tab 1. Tab 1 then sends its own code with the wrong verifier. The server hashes it, and the result does not match the challenge stored with that code, so it answers invalid_grant. The verifier of tab 2 is still there, so tab 2 works. Storing each verifier under its login's state prevents this."
- Tags: `pkce`, `code-verifier`, `localstorage`, `invalid-grant`
- References: `PKCE Authorization Flow`, `Visualization`

**auth-q33** (`advanced`)

- Scenario: "To get rid of a login error, a team builds one code_verifier into the JavaScript of its single-page app. Every login now uses this verifier with S256, and every login works."
- Prompt: "Why is this unsafe?"
- Options:
  1. **"Anyone can read the verifier in the app, so someone else can redeem a leaked code that is unused and has not expired"** (correct, index 0)
  2. "The server can calculate the user's password from a challenge that never changes"
  3. "S256 works only once for each verifier, so later logins run without PKCE"
  4. "The verifier now appears in the address bar of every login"
- Explanation: "PKCE makes a leaked code useless only if nobody else has the verifier. Everyone who opens the app receives its JavaScript, and the verifier with it. The hashes still match, so the server cannot see a difference between the app and someone else. RFC 9700 requires a challenge that is specific to each transaction. Servers are encouraged to detect constant values, but an app cannot rely on that."
- Tags: `pkce`, `code-verifier`, `public-clients`, `code-interception`
- References: `PKCE Authorization Flow`, `Visualization`

**Simulated, 200 identical runs each:**

| Question | Run | Result |
|---|---|---|
| q32 | Start tab 1, start tab 2, finish tab 1, finish tab 2 | 400 `invalid_grant`, then 200 |
| q32, option 1 | The same with separate storage for each tab | 200 and 200, but `localStorage` is shared |
| q33 | A leaked code with the fixed verifier | 200 |
| q33 | The same code after it was used, and after it has expired | 400 and 400, so "unused and has not expired" is needed |
| q33, option 3 | Two logins with the same verifier | The comparison runs both times, and a wrong verifier still gets 400 |
| q33, option 4 | The values in the address bar | Only the challenge and the code |

## Deliberately left out

- **`sessionStorage` as a path**, and the case where a page opens the second tab itself. That tab starts with a copy of the first one's `sessionStorage`.
- **What a fixed verifier does to the CSRF protection.** An app that relies on PKCE alone would probably lose that too. This was not simulated.
- Double clicks on "Sign in", React's StrictMode, a reloaded callback page, and a code that is sent twice. Their results depend on timing or on the server.
- `plain`, the downgrade attack, `nonce`, `iss`, refresh tokens and ID tokens.
- A BFF, which avoids tokens in the browser. The BFF section covers it.
- How to keep codes out of an error log. A real team would do that too.
- Script injection (XSS). PKCE does not protect against it.
- Anything about finding or using leaked codes beyond what RFC 9700 describes.

## Claim sources

"Run" is a simulation from "Checked on 2026-12-28". RFCs are at [rfc-editor.org](https://www.rfc-editor.org/). All were read on 2026-12-28.

| Beat | Claim | Source |
|---|---|---|
| all | Every answer and every snapshot | Run. It follows from the rules below. It does not show how one real server behaves |
| main 1 | An app in the browser is a public client, without a secret | RFC 10017 §6.3.1: it "does not possess client credentials" |
| main 1 | PKCE has a new verifier for every login | RFC 7636 §1.1: "A unique code verifier is created for every authorization request" |
| main 2 | The challenge is the SHA-256 hash, as base64url | RFC 7636 §4.2 |
| main 2 | The verifier has to be stored, because the tab leaves the app | Inferred: a page's variables do not survive the redirect |
| main 3 | The address contains the challenge and not the verifier | RFC 7636 §4.3 |
| main 3 | The challenge cannot be used without the verifier | RFC 7636 §7.2 |
| main 4 | All tabs share `localStorage` | RFC 10017 §8.5: it "is shared across all tabs" |
| main 6 | The server keeps the challenge with the code | RFC 7636 §4.4 |
| main 6 | The code comes back in the address | RFC 6749 §4.1.2 |
| main 7, per-login 3 | The page itself sends the token request | RFC 10017 §6.3.1: it "uses a browser API (e.g., [Fetch]) to make a POST request to the token endpoint" |
| main 8 | Hash, compare, `invalid_grant` | RFC 7636 §4.6: "an error response indicating "invalid_grant" [...] MUST be returned" |
| main 8 | Status 400, and other causes of the same error | RFC 6749 §5.2 |
| main 9 | Tab 2 still works | Run (outline; research, case 34) |
| per-login 1, 2 | The server sends `state` back unchanged | RFC 6749 §4.1.2: "The exact value received from the client" |
| per-login 1 | Storing a verifier under its `state` | A design that follows from the bug. No RFC names a place for the verifier. Run (case 37) |
| per-login 4 | The API gets the access token and checks it | RFC 6750 §2.1; RFC 9068 §4 for tokens in JWT form |
| per-login 5, fixed 3 | A code in an address can end up in a log | RFC 9700 §3 (A3): "URLs stored/logged by browsers (history), proxy servers, and operating systems". The crash and this log are authored |
| per-login 6 | A code without its verifier is useless | RFC 9700 §4.5.3.1: "an attacker cannot redeem a stolen authorization code [...] without knowledge of the code_verifier" |
| fixed 1 | A constant challenge is not allowed, and a server may not notice it | RFC 9700 §2.1.1: it "MUST be transaction-specific", and servers "are encouraged to make a reasonable effort at detecting" constant values |
| fixed 4 | Everyone can read the verifier in the app | RFC 10017 §6.3.1: the code "is first loaded from a static web host into the browser". That everyone can read it is inferred |
| fixed 5 | A token works for whoever has it | RFC 6750 §1.2: "Any party in possession of a bearer token (a "bearer") can use it to get access to the associated resources" |
| Page | An app may rely on PKCE against CSRF | RFC 9700 §2.1: clients that "have ensured that the authorization server supports" PKCE "MAY rely on the CSRF protection provided by PKCE" |
| Page | `sessionStorage` is separate for each tab | RFC 10017 §8.5: it "is not shared between multiple tabs". The copy: [Storage Standard §4.3](https://storage.spec.whatwg.org/) |

## UNSOURCED

- Until the corrections pull request adds the proposed text, two tabs, `invalid_grant` and the fixed verifier are outside the report. They rest on the RFCs and the simulations.
- **How often this bug happens** in real apps. No figures were found.
- **Behaviour in a real browser** and at a real authorization server. Tabs, storage and servers were simulated.
- Whether a failed attempt uses up a code, and how many servers detect a constant challenge.
- The shop, Sam, the crash, the error log and the clock times are made up.

## Open questions

1. **Should the text below the scenario show only on an ending?** Recommended: yes. The takeaway says that every login needs a new verifier, which would give away the choice. #276 does the same.
2. **Is it enough that the caption on `server-was-right` says that tab 2 would work, without showing it?** Recommended: yes. Showing it needs a tenth beat in `main`, just before the choice, and quiz question q32 asks about it.
3. **Should three doubtful sentences stay as they are for now?** Recommended: yes, because no primary source was found that decides them: "mathematically impossible to forge" (`S/Introduction.tsx`, line 83), "Vulnerable to XSS, token theft, CSRF" (`V/BFFPattern2D.tsx`, line 258) and "unphishable factors" (Report, line 58).
