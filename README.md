# 🌍 Blockchain-based Refugee Aid Supply Tracker

Welcome to a transparent, decentralized solution for tracking refugee camp supplies on the Stacks blockchain! This project ensures that aid supplies—food, medical kits, blankets, and more—are tracked from donors to recipients, preventing diversion and building trust in humanitarian aid delivery.

## ✨ Features

🔍 End-to-end supply chain transparency with immutable records  
📦 Register and track aid packages with unique identifiers  
✅ Verify delivery at refugee camps with multi-party confirmation  
💰 Tokenized donor incentives for contributions  
🚨 Flag suspicious activities like duplicate or diverted supplies  
📊 Real-time analytics for aid distribution impact  
🛡️ Secure identity management for stakeholders  
🔐 Auditable logs for accountability in crisis zones  

## 🛠 How It Works

**For Donors**  
- Register as a verified donor with a unique blockchain identity.  
- Submit aid packages with details (e.g., type, quantity, destination).  
- Receive tokenized rewards for confirmed deliveries.  

**For Logistics Providers**  
- Log transport milestones (e.g., warehouse, transit, camp arrival).  
- Use smart contracts to update package status immutably.  

**For Camp Managers**  
- Verify receipt of supplies at refugee camps.  
- Flag discrepancies or missing items for investigation.  

**For Auditors and NGOs**  
- Access immutable logs to audit supply chains.  
- Analyze distribution patterns for equitable aid allocation.  

## 📑 Smart Contracts (Clarity)

1. **DonorRegistry**  
   - Registers donors with verified identities (principal addresses).  
   - Stores donor metadata (name, region, contact hash).  
   - Ensures only verified donors can initiate aid packages.  

2. **SupplyPackage**  
   - Creates unique aid packages with details (ID, type, quantity, destination).  
   - Assigns a hash for each package to prevent tampering.  
   - Links packages to donor and destination camp.  

3. **LogisticsTracker**  
   - Logs transport milestones (e.g., dispatched, in-transit, delivered).  
   - Requires multi-signature approval from logistics providers.  
   - Prevents unauthorized updates to package status.  

4. **DeliveryVerification**  
   - Allows camp managers to confirm receipt of supplies.  
   - Cross-checks package hash and quantity against original records.  
   - Triggers donor rewards upon successful verification.  

5. **RewardSystem**  
   - Issues tokenized rewards (e.g., AidTokens) to donors for verified deliveries.  
   - Manages token minting and burning to prevent inflation.  
   - Tracks donor contributions for transparency.  

6. **DiscrepancyFlagger**  
   - Enables camp managers to flag missing or tampered packages.  
   - Logs flags immutably for investigation by auditors.  
   - Restricts flagged packages from further processing until resolved.  

7. **AuditLog**  
   - Maintains a tamper-proof audit trail of all supply chain actions.  
   - Provides public read access for transparency to NGOs and auditors.  
   - Supports queries for specific package or donor histories.  

8. **AnalyticsDashboard**  
   - Aggregates anonymized data on aid distribution (e.g., camps served, items delivered).  
   - Provides on-chain analytics for real-time impact reporting.  
   - Restricts sensitive data access to authorized principals.  

## 🚀 Getting Started

### Prerequisites
- [Stacks CLI](https://docs.stacks.co/stacks-101/cli) for deploying contracts.
- [Clarity VS Code Extension](https://marketplace.visualstudio.com/items?itemName=HiroSystems.clarity) for coding.
- A Stacks wallet for testing (e.g., Hiro Wallet).

### Installation
1. Clone this repository:
   ```bash
   git clone https://github.com/your-repo/refugee-aid-tracker.git
   ```
2. Navigate to the project directory:
   ```bash
   cd refugee-aid-tracker
   ```
3. Deploy contracts to Stacks testnet:
   ```bash
   stacks deploy contracts/*.clar
   ```

### Usage
1. **Register as a Donor**:
   - Call `DonorRegistry::register-donor` with your details.
   - Example: `(register-donor "UNICEF" "Global" (sha256 "contact-info"))`

2. **Create an Aid Package**:
   - Use `SupplyPackage::create-package` to register supplies.
   - Example: `(create-package "food-001" "Rice 100kg" 100 "Camp-A")`

3. **Track Logistics**:
   - Logistics providers call `LogisticsTracker::update-milestone`.
   - Example: `(update-milestone "food-001" "in-transit" "2025-08-24T16:31:00Z")`

4. **Verify Delivery**:
   - Camp managers call `DeliveryVerification::confirm-delivery`.
   - Example: `(confirm-delivery "food-001" 100)`

5. **Audit and Analyze**:
   - Query `AuditLog::get-package-history` or `AnalyticsDashboard::get-stats`.
   - Example: `(get-package-history "food-001")`

## 🛡️ Security Considerations
- **Multi-signature**: Logistics updates require approvals from multiple parties.  
- **Immutable Hashes**: Package details are hashed to prevent tampering.  
- **Role-based Access**: Only authorized principals can call sensitive functions.  
- **Flagging Mechanism**: Prevents diversion by locking flagged packages.  

## 🌟 Impact
This platform addresses real-world challenges in humanitarian aid by:  
- Reducing diversion through transparent tracking.  
- Building donor trust with verifiable delivery records.  
- Enabling equitable aid distribution in crisis zones.  
- Providing data-driven insights for NGOs and governments.  

## 📜 License
MIT License - feel free to fork and contribute!
