# CAW Projects — Free Audit Preparation | آماده‌سازی ممیزی رایگان

Prepared 2026-12-07. This is the frozen scope to submit for human review.
آماده‌شده ۷ دسامبر ۲۰۲۶. این محدوده فریز شده برای ارسال به ممیزی انسانی است.

## 1. Scope | محدوده

6 contracts, 897 lines total (main contracts only, mocks excluded), Solidity **0.8.24 pinned** everywhere, Hardhat, 59 tests — all passing.

| Project | Main contract | SHA-256 (first 16) |
|---|---|---|
| caw-bounty | CawBounty.sol | 96b622a94140a7aa |
| caw-tips | CawTips.sol | (see slither-report.txt) |
| caw-polls | CawPolls.sol | 5d9e4c8898e32f41 |
| caw-pay | CawPay.sol | 4c2604e76d02d378 |
| caw-raffle | CawRaffle.sol | 5597a61f7b09d26a |
| caw-lock | CawLock.sol | 9cbeab5162aab2729 |

**Out of scope (do not audit):** `MockCAW.sol` and other files under `contracts/mocks/` — test-only ERC-20 stand-ins with permissionless `mint()`, labelled TEST ONLY, never to be deployed live. The real CAW token is external and is **not** in scope; no contract mints, burns, or changes it.

**In scope, by design:** all six contracts take an external `IERC20` CAW address in the constructor. No owner / admin / multisig / proxy / upgrade path exists in any contract. No post-quantum cryptography is claimed anywhere.

## 2. Free automated audit actually run | ممیزی خودکار رایگان انجام‌شده

**Slither 0.11.6** (Trail of Bits, free, open source) — run on every main contract with solc 0.8.24. Full output: `slither-report.txt`.

- **Before fixes:** 24 findings, all INFO level. **After pinning the compiler to 0.8.24:** **18 findings, all INFO level, 0 HIGH / 0 MEDIUM / 0 LOW.**
- **CawTips: 0 findings.**

### Triage (every finding, honestly)

| Detector | Where | Verdict |
|---|---|---|
| `timestamp` (×5) | Deadlines in bounty, polls, pay, raffle, lock | **Accepted by design** — deadlines must use `block.timestamp`; a miner can shift it by seconds, which cannot change any outcome here (deadlines are days long). |
| `weak-prng` (×1) | `CawRaffle.drawWinner` — winner from `blockhash` | **Known limitation, disclosed** in the contract and README — weak randomness, small friendly raffles only; a VRF version is the planned upgrade. |
| `reentrancy-no-eth` / `reentrancy-benign` (×3) | `CawRaffle.buyTickets`, `CawLock.lock` (state written after an external call) | **Mitigated** — every fund-moving function carries an inline `nonReentrant` guard; verified by reading the code. Slither flags the pattern, the guard blocks the attack. |
| `cache-array-length` (×1) | `CawRaffle` loop over `entries.length` | **Gas nit only** — no security impact; noted for the next cleanup. |
| `solc-version` | was in all 6 contracts (`^0.8.20`) | **Fixed** — compiler pinned to exactly 0.8.24 in every contract and every Hardhat config; re-tested (59/59 passing) and re-run through Slither (finding gone). |

**Not run here:** Aderyn (needs Rust/cargo, not installed on this machine — a human reviewer can run it in one command) and fuzz/invariant testing (Echidna/Medusa/Foundry) — recommended as the next free step before any paid audit.

## 3. Threat model & invariants | مدل تهدید و ویژگی‌های ثابت

- **Attacker = any user.** There is no privileged role to steal; the worst an attacker can do is call public functions.
- **Invariants an auditor should check:** (1) escrowed CAW in CawBounty can only leave to the approved worker or back to the poster; (2) CawPay never holds CAW after a payment (split sums to exactly the invoice amount, no dust); (3) CawLock early withdrawal always pays exactly 95% to the owner and 5% to the pool; (4) CawRaffle pays exactly 95% winner / 5% pool, once; (5) a vote can never be counted twice; (6) a tip can never be paid twice from one call.
- **Known honest limitations (do not report as new findings):** raffle randomness is weak (blockhash); polls weight votes by CAW balance at vote time, not a true snapshot; MockCAW is freely mintable by design for tests.

## 4. Where to submit for free human review | کجا برای ممیزی انسانی رایگان بفرستیم

### A. Ethereum Foundation Security Subsidy (free money toward an audit) — APPLY FIRST
- **What:** EF subsidy of up to 30% of audit cost, via Areta. Monthly cohorts.
- **First step:** fill the form at https://areta.fillout.com/t/bFJzDt3p1rus (verify at ethereum.areta.market). Submit: this repo/snapshot + scope above + Slither report + tests + deployment plan.
- **Caveat (honest):** the program is for mainnet builders; eligibility of a testnet-only community project is **unconfirmed** — the application itself will tell us.

### B. Cyfrin — private audit quote (paid, but the quote is free)
- **First step:** https://www.cyfrin.io/ → request a quote. Submit the same package (repo + frozen scope + Slither output + known issues + build/test instructions).
- **Why:** startup-friendly, median 7-day engagement, 282 public reports.

### C. Sherlock — quote to compare (free to ask)
- **First step:** https://www.sherlock.xyz/ → Contact our team. Compare in researcher-days with Cyfrin's quote.

### D. CodeHawks contest — CHECK FIRST, do not rely on it yet
- CodeHawks (https://codehawks.cyfrin.io/) showed a **maintenance page on 2026-12-07** — re-checked live at 00:36 EST the same day: the site redirects to https://maintenance.cyfrin.io/ ("We're making things better. Thank you for your patience.") with no contests shown. Do not plan a contest there until it is back. Cantina (https://cantina.xyz/competitions) is the live alternative for contests; realistic pools $20k–$50k+ (not free — the pool is the prize).

### E. What NOT to do
- Do **not** pay anyone who DMs on Telegram offering an audit.
- Do **not** trust an "audited" badge without a full public report on the auditor's own site, naming the exact commit hash.
- **Code4rena is winding down since May 2026 — do not plan a contest there.**

## 5. Submission checklist (for the person who sends it)
- [x] Code frozen (this snapshot; SHA-256s above)
- [x] Slither run + triaged (report in this folder)
- [x] Tests green from a clean install (59/59)
- [x] Compiler pinned (0.8.24), no TODOs in scope
- [x] Known issues written down (§2–§3 above)
- [ ] Fuzz/invariant tests (Echidna or Foundry) — free, next step
- [ ] Deployment plan (which chain/testnet, constructor params) — fill in before submitting
- [ ] Aderyn run (one command, needs Rust/cargo)

⚠️ **This is not an audit.** Slither is a machine check; it cannot replace human review. Nothing here may be presented as "audited".
