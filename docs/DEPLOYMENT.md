# Deployment and Raspberry Pi Guide

## Application

1. Copy `.env.example` to `.env.local`.
2. Configure the Supabase URL and anonymous key.
3. Run `npm.cmd install`.
4. Run `npm.cmd run build`.
5. Apply all SQL migrations in lexical order. Promote a trusted, verified account to `admin` using the SQL in the project README; do not use client-side role metadata.

## Local blockchain

1. Run `npx.cmd hardhat node`.
2. In a second terminal run `npx.cmd hardhat run scripts/deploy.cjs --network localhost`.
3. Set the deployed address in `VITE_PAYMENT_AUDIT_CONTRACT_ADDRESS`.
4. Set `VITE_PAYMENT_AUDIT_CHAIN_ID=31337`.
5. Add the Hardhat network to MetaMask:
   - RPC: `http://127.0.0.1:8545`
   - Chain ID: `31337`
   - Currency: `ETH`

## Sepolia testnet

1. Create a dedicated deployment wallet; never use a personal or mainnet wallet.
2. Set `SEPOLIA_RPC_URL` and `DEPLOYER_PRIVATE_KEY` as deployment-shell environment variables.
3. Obtain test ETH from a Sepolia faucet.
4. Run `npx.cmd hardhat run scripts/deploy.cjs --network sepolia`.
5. Set the returned address as `VITE_PAYMENT_AUDIT_CONTRACT_ADDRESS` and `VITE_PAYMENT_AUDIT_CHAIN_ID=11155111`.
6. Configure MetaMask for Sepolia and verify the contract on a block explorer.

## Raspberry Pi security test node

The Raspberry Pi is optional hardware for the academic network test environment:

1. Install Raspberry Pi OS and apply operating-system updates.
2. Enable a host firewall and restrict SSH with SSH keys.
3. Place the test system on an isolated VLAN or lab network segment.
4. Run local Nmap authorization scans, OWASP ZAP scans, and application test traffic only on owned systems.
5. Store scan logs on an external SSD and retain no real credentials or payment data.
