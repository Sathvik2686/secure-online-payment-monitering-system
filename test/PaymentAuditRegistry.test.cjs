const { expect } = require('chai');
const { ethers } = require('hardhat');

describe('PaymentAuditRegistry', function () {
  async function deployRegistry() {
    const registry = await ethers.deployContract('PaymentAuditRegistry');
    await registry.waitForDeployment();
    return registry;
  }

  it('anchors and verifies a payment audit record', async function () {
    const [sender] = await ethers.getSigners();
    const registry = await deployRegistry();
    const recordHash = ethers.keccak256(ethers.toUtf8Bytes('payment-record-1'));
    const transactionIdHash = ethers.keccak256(ethers.toUtf8Bytes('TXN-001'));

    await expect(registry.anchorPayment(recordHash, transactionIdHash, 72, 1))
      .to.emit(registry, 'PaymentAudited');

    const [, submittedBy, riskScore, status, , exists] =
      await registry.verifyPayment(recordHash);
    expect(submittedBy).to.equal(sender.address);
    expect(riskScore).to.equal(72);
    expect(status).to.equal(1);
    expect(exists).to.equal(true);
    expect(await registry.getRecordCount()).to.equal(1);
  });

  it('rejects duplicate anchors', async function () {
    const registry = await deployRegistry();
    const recordHash = ethers.keccak256(ethers.toUtf8Bytes('payment-record-2'));
    const transactionIdHash = ethers.keccak256(ethers.toUtf8Bytes('TXN-002'));

    await registry.anchorPayment(recordHash, transactionIdHash, 10, 0);
    await expect(
      registry.anchorPayment(recordHash, transactionIdHash, 10, 0),
    ).to.be.revertedWithCustomError(registry, 'RecordAlreadyAnchored');
  });

  it('rejects invalid risk and status values', async function () {
    const registry = await deployRegistry();
    const recordHash = ethers.keccak256(ethers.toUtf8Bytes('invalid-record'));

    await expect(
      registry.anchorPayment(recordHash, ethers.id('TXN-003'), 101, 0),
    ).to.be.revertedWithCustomError(registry, 'InvalidRiskScore');
    await expect(
      registry.anchorPayment(recordHash, ethers.id('TXN-003'), 50, 2),
    ).to.be.revertedWithCustomError(registry, 'InvalidStatus');
  });

  it('reports unknown records during verification', async function () {
    const registry = await deployRegistry();
    const unknownHash = ethers.keccak256(ethers.toUtf8Bytes('unknown'));
    const [, , , , , exists] = await registry.verifyPayment(unknownHash);
    expect(exists).to.equal(false);
  });
});
