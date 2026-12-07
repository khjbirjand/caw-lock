# REVIEW — hostile findings and fixes (CawLock)

## 1. Reentrancy on withdrawal: an owner contract could withdraw twice
**Finding:** a naive `withdraw` would transfer the tokens first and mark the lock withdrawn afterwards. A malicious owner contract could re-enter `withdraw` in its fallback and take the same lock twice.
**Fix:** checks-effects-interactions plus an explicit `nonReentrant` guard: `l.withdrawn = true` is set *before* any transfer. The test asserts the second withdrawal reverts with "already withdrawn".

## 2. Penalty math could silently round against the pool or the owner
**Finding:** a naive version might compute the penalty as `amount / 20` (same as 5% only when divisible) or compute the owner's share first and send the remainder to the pool, letting rounding dust leak to one side.
**Fix:** the penalty is computed once as `(amount * 500) / 10_000` and the owner receives exactly `amount - penalty`, so penalty + received always equals the locked amount. The test pins the split with 1000 CAW: 950 to the owner, 50 to the pool.

## 3. One lock per user would be too rigid — and shared state could leak between locks
**Finding:** a naive version keyed by user address (`locks[msg.sender]`) would allow only one lock per user and would let withdrawing one lock overwrite another's state.
**Fix:** locks live in a `mapping(uint256 => Lock)` keyed by an incrementing `nextLockId`, so each user can hold many locks with independent unlock times. The test creates two locks for one user, withdraws one early, and asserts the other is untouched. `locksOf(owner)` enumerates a user's locks.

## 4. An unlock time in the past would make the "lock" meaningless
**Finding:** a naive `lock` without a time check would accept `unlockTime` in the past, so the funds would never actually be locked — the penalty and the whole point of the vault would be bypassed.
**Fix:** `lock` requires `unlockTime > block.timestamp` and reverts with "unlock in past". The test covers it.

## 5. A fake "CAW" could be passed at deployment
**Finding:** the constructor takes any address as the token. Deploying with the wrong token would lock worthless tokens while users think they locked CAW.
**Fix:** the contract cannot verify on-chain that an address is the real CAW token, so we handle this honestly in the docs: deploy.js takes the token from an explicit `CAW_TOKEN` env var, the README says CAW is external and never redeployed, and the deploy script prints the token address used so the deployer can verify it. The constructor still rejects the zero address.
