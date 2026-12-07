# 🔒 CawLock — Time-Lock Vault for CAW

✅ 8 tests passing · 🔍 Slither 0.11.6: 3 findings, all INFO level, 0 HIGH / 0 MEDIUM

> **Not audited. Testnet only. Never deploy to mainnet as-is.**

## 🔍 Audit

We ran **Slither 0.11.6** (Trail of Bits' free static analyzer) on `contracts/CawLock.sol` with solc **0.8.24**. It found **3 results, all INFO level — 0 HIGH, 0 MEDIUM, 0 LOW.**
- `reentrancy-benign` — state written after an external call in `lock()`; **mitigated** — every fund-moving function carries an inline `nonReentrant` guard.
- `timestamp` — unlock times use `block.timestamp` by design (unlock times are days away; a shift of seconds changes nothing).

Full report: [`../audit-free/slither-report.txt`](../audit-free/slither-report.txt) · Triage and audit-submission pack: [`../audit-free/AUDIT-PREP.md`](../audit-free/AUDIT-PREP.md)

⚠️ **This is a machine check, not a human audit — nothing here may be presented as audited.**

## 🏗️ What we built

We built a time-lock vault for CAW. You lock your CAW until a date you choose. If you wait until the unlock time, you get everything back for free. If you need it early, you can still take it out — but you pay a 5% penalty, and that penalty goes to a community pool address fixed at deployment.

You can have as many locks as you want, each with its own unlock time. Every lock has its own id, and each lock can be withdrawn exactly once, only by its owner.

There is no owner, no admin, no multisig and no proxy. Once deployed, nobody can change the penalty, the pool address, or touch anyone's lock.

**About CAW:** CAW is an external ERC20 token. This contract only receives and sends CAW through the standard token interface. It never mints, burns, changes or redeploys CAW. The token address and the community pool address are passed in the constructor and can never be changed.

**About identity:** this project does not need usernames, so we use plain addresses and do not touch any name registry.

## ⚙️ How it works

1. Deploy with: the CAW token address and the community pool address. Both are immutable.
2. Approve the contract to spend your CAW, then call `lock(amount, unlockTime)` with an unlock time in the future. You get a lock id back.
3. Withdraw with `withdraw(lockId)`:
   - **On time** (`now >= unlockTime`): the full amount returns to you, free.
   - **Early** (`now < unlockTime`): 5% goes to the community pool, 95% returns to you.
4. `locksOf(owner)` lists all lock ids belonging to an address, so you can keep track of several locks at once.

## 🟢 Super Simple Quick Start

**Step 1.** Open the terminal and go into this folder:

```
cd caw-lock
```

**Step 2.** Install the tools (this downloads Hardhat and ethers — it may take a minute):

```
npm install
```

**Step 3.** Check the contract compiles:

```
npx hardhat compile
```

**Step 4.** Run the tests:

```
npx hardhat test
```

**Step 5.** If the last line says `passing` and there are no failures, it works.

**Step 6.** To deploy on a testnet only, set the two values (testnet addresses only) and run:

```
CAW_TOKEN=0x... COMMUNITY_POOL=0x... npx hardhat run scripts/deploy.js --network sepolia
```

## ✅ Tests

`npx hardhat test` — 8 tests: constructor guards (zero token/pool), creating a lock and holding the tokens, zero-amount and past-unlock-time reverts, on-time withdrawal in full for free, early withdrawal split exactly 95/5, only the owner can withdraw, a lock withdraws exactly once, and multiple locks per user with independent unlock times.

## 📬 Contact

Find us here: 💻 GitHub — [khjbirjand](https://github.com/khjbirjand) (CAW community) · [HamedAsoodeh](https://github.com/HamedAsoodeh)

## 📄 License

MIT. See `LICENSE`.
