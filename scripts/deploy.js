const { ethers } = require("hardhat");

// Deploy CawLock to a TESTNET only. Not audited — never mainnet.
// Usage (testnet only):
//   CAW_TOKEN=0x... COMMUNITY_POOL=0x... \
//   npx hardhat run scripts/deploy.js --network sepolia
async function main() {
  const caw = process.env.CAW_TOKEN;
  const pool = process.env.COMMUNITY_POOL;
  if (!caw || !pool) throw new Error("Set CAW_TOKEN and COMMUNITY_POOL (testnet addresses only).");
  const Lock = await ethers.getContractFactory("CawLock");
  const vault = await Lock.deploy(caw, pool);
  await vault.waitForDeployment();
  console.log("CawLock deployed to:", await vault.getAddress());
  console.log("Community pool (receives the 5% early-withdrawal penalty):", pool);
  console.log("CAW token (external, never redeployed):", caw);
  console.log("Early-withdrawal penalty: 5%. On-time withdrawal: free.");
}
main().catch((e) => { console.error(e); process.exit(1); });
