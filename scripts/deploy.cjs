async function main() {
  const [deployer] = await ethers.getSigners();
  console.log('Deploying with account:', await deployer.getAddress());

  const registry = await ethers.deployContract('PaymentAuditRegistry');
  await registry.waitForDeployment();

  console.log('PaymentAuditRegistry deployed to:', await registry.getAddress());
  console.log(
    'Set VITE_PAYMENT_AUDIT_CONTRACT_ADDRESS to this address before building the frontend.',
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
