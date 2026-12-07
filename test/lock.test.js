const { expect } = require("chai");
const { ethers } = require("hardhat");

async function deploy() {
  const [deployer, pool, alice, bob] = await ethers.getSigners();
  const MockCAW = await ethers.getContractFactory("MockCAW");
  const caw = await MockCAW.deploy();
  await caw.waitForDeployment();
  const Lock = await ethers.getContractFactory("CawLock");
  const vault = await Lock.deploy(await caw.getAddress(), pool.address);
  await vault.waitForDeployment();
  for (const u of [alice, bob]) {
    await caw.mint(u.address, ethers.parseUnits("10000", 18));
    await caw.connect(u).approve(await vault.getAddress(), ethers.parseUnits("10000", 18));
  }
  return { caw, vault, pool, alice, bob };
}

const AMOUNT = ethers.parseUnits("1000", 18);

describe("CawLock", function () {
  it("rejects a zero token address and zero pool", async function () {
    const { caw, pool } = await deploy();
    const Lock = await ethers.getContractFactory("CawLock");
    await expect(Lock.deploy(ethers.ZeroAddress, pool.address)).to.be.revertedWith("no token");
    await expect(Lock.deploy(await caw.getAddress(), ethers.ZeroAddress)).to.be.revertedWith("no pool");
  });

  it("creates a lock, holds the tokens and returns a lock id", async function () {
    const { caw, vault, alice } = await deploy();
    const now = (await ethers.provider.getBlock("latest")).timestamp;
    await expect(vault.connect(alice).lock(AMOUNT, now + 86400))
      .to.emit(vault, "Locked").withArgs(0, alice.address, AMOUNT, now + 86400);
    const l = await vault.locks(0);
    expect(l.owner).to.equal(alice.address);
    expect(l.amount).to.equal(AMOUNT);
    expect(l.withdrawn).to.equal(false);
    expect(await caw.balanceOf(await vault.getAddress())).to.equal(AMOUNT);
    expect(await vault.locksOf(alice.address)).to.deep.equal([0n]);
  });

  it("rejects zero amount and an unlock time in the past", async function () {
    const { vault, alice } = await deploy();
    await expect(vault.connect(alice).lock(0, Math.floor(Date.now() / 1000) + 100)).to.be.revertedWith("amount zero");
    await expect(vault.connect(alice).lock(AMOUNT, 1)).to.be.revertedWith("unlock in past");
  });

  it("on-time withdrawal returns the full amount for free", async function () {
    const { caw, vault, alice } = await deploy();
    const now = (await ethers.provider.getBlock("latest")).timestamp;
    await vault.connect(alice).lock(AMOUNT, now + 100);
    const before = await caw.balanceOf(alice.address);
    await ethers.provider.send("evm_increaseTime", [101]);
    await ethers.provider.send("evm_mine");
    await expect(vault.connect(alice).withdraw(0))
      .to.emit(vault, "Withdrawn").withArgs(0, alice.address, AMOUNT, 0);
    expect(await caw.balanceOf(alice.address)).to.equal(before + AMOUNT);
  });

  it("early withdrawal pays exactly 5% to the pool and 95% to the owner", async function () {
    const { caw, vault, pool, alice } = await deploy();
    const now = (await ethers.provider.getBlock("latest")).timestamp;
    await vault.connect(alice).lock(AMOUNT, now + 86400);
    const poolBefore = await caw.balanceOf(pool.address);
    const before = await caw.balanceOf(alice.address);
    await expect(vault.connect(alice).withdraw(0))
      .to.emit(vault, "Withdrawn").withArgs(0, alice.address, ethers.parseUnits("950", 18), ethers.parseUnits("50", 18));
    expect(await caw.balanceOf(pool.address)).to.equal(poolBefore + ethers.parseUnits("50", 18));
    expect(await caw.balanceOf(alice.address)).to.equal(before + ethers.parseUnits("950", 18));
  });

  it("only the lock owner can withdraw", async function () {
    const { vault, alice, bob } = await deploy();
    const now = (await ethers.provider.getBlock("latest")).timestamp;
    await vault.connect(alice).lock(AMOUNT, now + 86400);
    await expect(vault.connect(bob).withdraw(0)).to.be.revertedWith("not owner");
  });

  it("a lock can be withdrawn exactly once", async function () {
    const { vault, alice } = await deploy();
    const now = (await ethers.provider.getBlock("latest")).timestamp;
    await vault.connect(alice).lock(AMOUNT, now + 100);
    await ethers.provider.send("evm_increaseTime", [101]);
    await ethers.provider.send("evm_mine");
    await vault.connect(alice).withdraw(0);
    await expect(vault.connect(alice).withdraw(0)).to.be.revertedWith("already withdrawn");
  });

  it("multiple locks per user each have their own unlock time", async function () {
    const { vault, alice } = await deploy();
    const now = (await ethers.provider.getBlock("latest")).timestamp;
    await vault.connect(alice).lock(AMOUNT, now + 100);
    await vault.connect(alice).lock(AMOUNT, now + 86400);
    expect(await vault.nextLockId()).to.equal(2);
    expect(await vault.locksOf(alice.address)).to.deep.equal([0n, 1n]);
    const l1 = await vault.locks(1);
    expect(l1.unlockTime).to.equal(now + 86400);
    // withdrawing lock 0 early does not touch lock 1
    await vault.connect(alice).withdraw(0);
    const l1After = await vault.locks(1);
    expect(l1After.withdrawn).to.equal(false);
    expect(l1After.amount).to.equal(AMOUNT);
  });
});
