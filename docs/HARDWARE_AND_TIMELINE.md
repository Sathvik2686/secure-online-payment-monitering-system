# Hardware Plan and Six-Month Timeline

## Proposed Hardware Budget

| Component | Qty. | Listed estimate (INR) | Use |
|---|---:|---:|---|
| Raspberry Pi 4 security test node | 1 | 4,000 | Isolated lab monitoring and test node |
| MicroSD card, 64 GB | 1 | 600 | Pi operating system and temporary logs |
| Laptop/development system | 1 | 0 (lab resource) | Application and contract development |
| External SSD | 1 | 3,500 | Test evidence and log storage |
| Network router/switch | 1 | 1,000 | Isolated test network |
| Cloud platform free tier | 1 | 0 | Optional Supabase/hosting trial; subject to current provider limits |
| Cooling fan | 1 | 400 | Pi cooling |
| Cables and accessories | 1 set | 800 | Pi/network setup |

The listed priced items total INR 10,300 before any unlisted taxes or shipping. The project brief gives a budget range of INR 9,000–15,000; obtain local quotes and retain receipts. The laptop and cloud estimate are not guaranteed free resources.

| Removed item | Estimate | Reason |
|---|---:|---|
| Enterprise security appliance | INR 50,000+ | Not needed for a software academic prototype |
| Dedicated blockchain server | INR 40,000+ | Local Hardhat chain or Sepolia testnet is sufficient |
| GPU security analysis cluster | INR 70,000+ | Not required for the proposed workload |

No hardware purchase or physical-device validation is claimed by this repository.

## Suggested Capstone Schedule

| Phase | Months | Activities and evidence |
|---|---|---|
| Capstone-1: study and design | 1 | Literature review; architecture; assets, trust boundaries, threat model, and scope |
| Capstone-1: prototype | 2 | UI, transaction schema, risk-rule prototype, contract design, and initial demo |
| Capstone-1: review | 3 | Review threat model and prototype; supervisor feedback; test plan and design report |
| Capstone-2: integration | 4 | Supabase project, RLS migrations, wallet, local chain, integration evidence |
| Capstone-2: validation | 5 | Contract, authorization, tamper, and application tests; Raspberry Pi lab if available |
| Capstone-2: finalization | 6 | Sepolia deployment, evaluation, limitations, final documentation, demo, and presentation |

Treat this as a proposed schedule. The team should replace it with dated milestones, owners, and actual test/deployment evidence.
