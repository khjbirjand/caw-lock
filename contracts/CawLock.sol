// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// CawLock — time-lock vault for CAW. NOT audited, testnet only.
// CAW is an EXTERNAL ERC20: this contract only receives and sends CAW
// through the standard transfer/transferFrom interface. It NEVER mints,
// burns, changes or redeploys CAW. The token address and the community
// pool address are set once in the constructor and are immutable.
// Identity: plain addresses. This project does not need usernames, so it
// does not touch any name registry.
// No owner, no admin, no multisig, no proxy: once deployed, nobody can
// change the penalty, the pool address, or touch anyone's lock.

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

contract CawLock {
    IERC20 public immutable caw;
    address public immutable communityPool;

    uint256 public constant PENALTY_BPS = 500; // 5% early-withdrawal penalty
    uint256 public nextLockId;

    struct Lock {
        address owner;
        uint256 amount;
        uint256 unlockTime;
        bool withdrawn;
    }

    mapping(uint256 => Lock) public locks;

    event Locked(uint256 indexed lockId, address indexed owner, uint256 amount, uint256 unlockTime);
    event Withdrawn(uint256 indexed lockId, address indexed owner, uint256 received, uint256 penalty);

    uint256 private _guardStatus = 1;
    modifier nonReentrant() {
        require(_guardStatus == 1, "reentrant");
        _guardStatus = 2;
        _;
        _guardStatus = 1;
    }

    constructor(address _caw, address _communityPool) {
        require(_caw != address(0), "no token");
        require(_communityPool != address(0), "no pool");
        caw = IERC20(_caw);
        communityPool = _communityPool;
    }

    /// Create a lock. The caller chooses their own unlock time; it must be
    /// in the future. Multiple locks per user are allowed, each with its
    /// own unlock time, tracked by its lock id.
    function lock(uint256 amount, uint256 unlockTime) external nonReentrant returns (uint256 lockId) {
        require(amount > 0, "amount zero");
        require(unlockTime > block.timestamp, "unlock in past");
        require(caw.transferFrom(msg.sender, address(this), amount), "lock failed");
        lockId = nextLockId;
        nextLockId++;
        locks[lockId] = Lock({
            owner: msg.sender,
            amount: amount,
            unlockTime: unlockTime,
            withdrawn: false
        });
        emit Locked(lockId, msg.sender, amount, unlockTime);
    }

    /// Withdraw a lock. On time (now >= unlockTime) the full amount is
    /// returned for free. Early withdrawal is possible but costs a 5%
    /// penalty, paid to the community pool; the owner receives the rest.
    /// Only the lock's owner can withdraw it, and each lock can be
    /// withdrawn exactly once.
    function withdraw(uint256 lockId) external nonReentrant {
        Lock storage l = locks[lockId];
        require(l.owner == msg.sender, "not owner");
        require(!l.withdrawn, "already withdrawn");
        l.withdrawn = true;
        uint256 penalty = 0;
        uint256 received = l.amount;
        if (block.timestamp < l.unlockTime) {
            penalty = (l.amount * PENALTY_BPS) / 10_000;
            received = l.amount - penalty;
            require(caw.transfer(communityPool, penalty), "penalty pay failed");
        }
        require(caw.transfer(msg.sender, received), "withdraw failed");
        emit Withdrawn(lockId, msg.sender, received, penalty);
    }

    function locksOf(address owner) external view returns (uint256[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < nextLockId; i++) {
            if (locks[i].owner == owner) count++;
        }
        uint256[] memory ids = new uint256[](count);
        uint256 j = 0;
        for (uint256 i = 0; i < nextLockId; i++) {
            if (locks[i].owner == owner) {
                ids[j] = i;
                j++;
            }
        }
        return ids;
    }
}
