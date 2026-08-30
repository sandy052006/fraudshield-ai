"""
rag/knowledge_base.py
=====================
Fraud investigation knowledge base for RAG (Phase 9).
20+ curated documents covering fraud patterns, regulations, and playbooks.
"""
from __future__ import annotations

FRAUD_KNOWLEDGE: list[dict] = [
    {
        "id": "kb001",
        "title": "Card-Present Skimming Attacks",
        "category": "fraud_pattern",
        "content": (
            "Card-present skimming occurs when fraudsters install physical devices on ATMs or POS terminals "
            "to capture card data. Key indicators: multiple ATM withdrawal transactions in short succession, "
            "unusual late-night ATM activity (00:00-05:00), transactions from ATMs in high-risk countries, "
            "followed by transactions in different geographic locations. Prevention: EMV chip adoption reduces "
            "skimming risk significantly. Analysts should flag accounts with ATM withdrawal patterns combined "
            "with late-night timing and high country risk scores."
        ),
    },
    {
        "id": "kb002",
        "title": "Crypto Exchange Fraud Patterns",
        "category": "fraud_pattern",
        "content": (
            "Cryptocurrency exchanges are high-risk merchant categories due to irreversible transactions. "
            "Common patterns: sudden large crypto purchases after account dormancy, multiple small crypto "
            "transactions to avoid detection (structuring), crypto purchases using newly issued cards, "
            "and transactions to high-risk country wallets. FraudShield assigns a 70/100 base risk signal "
            "to all Crypto Exchange transactions with 1.3x weight. Analysts should investigate crypto "
            "transactions above $500 that combine with other risk signals."
        ),
    },
    {
        "id": "kb003",
        "title": "Wire Transfer Fraud and AML",
        "category": "fraud_pattern",
        "content": (
            "Wire transfer fraud is prevalent in business email compromise (BEC) and romance scams. "
            "Red flags: wire transfers to first-time recipients, amounts just under reporting thresholds "
            "(structuring below $10,000), international wires to high-risk jurisdictions (NG, UA, PK), "
            "and rapid succession of transfers. AML regulations require reporting transactions over "
            "$10,000 (CTR). Wire transfers receive a 60/100 base risk signal in FraudShield. "
            "Suspicious activity reports (SARs) must be filed within 30 days of detection."
        ),
    },
    {
        "id": "kb004",
        "title": "Account Takeover (ATO) Detection",
        "category": "fraud_pattern",
        "content": (
            "Account takeover involves unauthorized access to legitimate accounts. Behavioral signals: "
            "sudden change in transaction geography, late-night authentication attempts, password reset "
            "followed by immediate large transactions, multiple failed authentication attempts, "
            "new device or IP not seen in account history. FraudShield detects late-night (00:00-05:00) "
            "transactions as a 55-point risk signal. Analysts should correlate declined transactions "
            "with subsequent approvals from different locations."
        ),
    },
    {
        "id": "kb005",
        "title": "Country Risk Assessment Framework",
        "category": "risk_framework",
        "content": (
            "FraudShield uses a 4-tier country risk system based on FATF blacklist/greylist, "
            "Transparency International CPI, and historical fraud rates. "
            "Tier 4 (Very High, 80pts): Nigeria (NG), Romania (RO), Ukraine (UA), Pakistan (PK), "
            "Bangladesh (BD), Vietnam (VN), Ghana (GH), Philippines (PH). "
            "Tier 3 (High, 55pts): Brazil (BR), Mexico (MX), Argentina (AR), South Africa (ZA), Kenya (KE), India (IN). "
            "Tier 2 (Medium, 20pts): Poland (PL), Italy (IT), Spain (ES), Portugal (PT), Greece (GR). "
            "Tier 1 (Low, 5pts): Germany, France, Netherlands, Sweden, Switzerland, Japan, Singapore, Australia, Canada, UK. "
            "Tier 0 (Very Low, 0pts): USA and others. Tier ≥3 triggers the High-Risk Country signal."
        ),
    },
    {
        "id": "kb006",
        "title": "Risk Score Interpretation Guide",
        "category": "risk_framework",
        "content": (
            "FraudShield composite risk scores (0-100) combine 7 weighted signals. "
            "Score 70-100 (Critical): Immediate analyst review required, likely fraud — auto-flag for investigation. "
            "Score 50-69 (High): Strong fraud indicators, review within 1 hour. "
            "Score 30-49 (Medium): Moderate risk, queue for next-business-day review. "
            "Score 0-29 (Low): Approve with standard monitoring. "
            "The ML model signal has 2.0x weight (strongest), followed by Crypto/Wire merchant (1.3x), "
            "Amount anomaly (1.2x), Country risk (1.0x), Late-night (0.8x), ATM (0.7x), Declined (0.6x). "
            "Multi-signal boost: 2 signals triggered adds 7%, 3+ signals adds 15% to composite score."
        ),
    },
    {
        "id": "kb007",
        "title": "ML Model Performance and Calibration",
        "category": "model_info",
        "content": (
            "FraudShield uses a Random Forest Classifier (150 estimators, max_depth=12, balanced class weights). "
            "Current metrics: ROC-AUC 0.779, Accuracy 80.6%, Precision 19.4%, Recall 60.9%, F1 0.294. "
            "Low precision is acceptable in fraud detection — we prefer catching more fraud (high recall) "
            "even at cost of false positives. Fraud threshold: 40% probability. "
            "Top features: log_amount (18%), cat_Crypto_Exchange (17%), hour_sin (9%), hour_cos (8%), "
            "cat_Wire_Transfer (7%). Dataset: 10,000 synthetic transactions, 6.7% fraud rate. "
            "Model retrained periodically; check /analytics/model-performance for current metrics."
        ),
    },
    {
        "id": "kb008",
        "title": "PCI-DSS Compliance Requirements",
        "category": "regulation",
        "content": (
            "Payment Card Industry Data Security Standard (PCI-DSS) v4.0 requirements relevant to fraud monitoring: "
            "Requirement 10: Log and monitor all access to system components and cardholder data. "
            "Requirement 10.7: Detect and report failures of critical security controls promptly. "
            "Requirement 12.10: Implement an incident response plan — fraud detection triggers this. "
            "Requirement 8.3: Use strong authentication for all users. "
            "FraudShield investigations and alert logs support PCI-DSS audit trail requirements. "
            "All declined transactions should be logged with reason codes for compliance reporting."
        ),
    },
    {
        "id": "kb009",
        "title": "Chargeback Investigation Workflow",
        "category": "investigation",
        "content": (
            "Chargeback process: Customer disputes → Issuing bank files chargeback → Merchant has "
            "20-45 days to respond. Investigation steps: "
            "1. Retrieve original transaction data and authorization record. "
            "2. Check if transaction had 3DS authentication. "
            "3. Compare cardholder location vs transaction location. "
            "4. Review account history for pattern changes. "
            "5. Check for prior disputed transactions from same account. "
            "6. Collect evidence: IP logs, device fingerprint, shipping address. "
            "FraudShield investigations module tracks chargeback cases with status workflow: "
            "open → in_progress → escalated → resolved → closed."
        ),
    },
    {
        "id": "kb010",
        "title": "SHAP Feature Attribution Guide",
        "category": "model_info",
        "content": (
            "SHAP (SHapley Additive exPlanations) explains individual ML predictions. "
            "Positive SHAP value = feature pushed score toward fraud (red). "
            "Negative SHAP value = feature pushed score toward legitimate (green). "
            "Key features for fraud: high log_amount (large transaction), cat_Crypto_Exchange=1, "
            "cat_Wire_Transfer=1, high hour_sin/cos values (night-time), high country_risk (3-4). "
            "Key features for legitimacy: common categories (Grocery, Restaurant), low amounts, "
            "daytime hours, low-risk countries (US, DE, JP), VISA/MC brand. "
            "Use the Explain button on any transaction in the Transactions page to see SHAP waterfall."
        ),
    },
    {
        "id": "kb011",
        "title": "Transaction Monitoring Best Practices",
        "category": "investigation",
        "content": (
            "Effective transaction monitoring requires layered analysis: "
            "1. Real-time scoring: Score every transaction at point of authorization using ML + rules. "
            "2. Behavioral analysis: Compare against account baseline (avg amount, typical merchants, usual geography). "
            "3. Network analysis: Detect mule accounts receiving proceeds from multiple fraud victims. "
            "4. Velocity rules: Flag accounts with >5 high-risk transactions in 24h. "
            "5. Amount structuring: Detect multiple transactions just below $1,000 or $10,000 thresholds. "
            "FraudShield currently implements real-time scoring via POST /predict and batch alerts via GET /alerts."
        ),
    },
    {
        "id": "kb012",
        "title": "Handling Critical Alerts — Analyst Playbook",
        "category": "investigation",
        "content": (
            "When a Critical alert fires (risk score ≥70, fraud_prob ≥75%): "
            "Step 1: Open investigation case immediately via Investigations page. "
            "Step 2: Check the SHAP breakdown — identify which signals fired. "
            "Step 3: If Crypto/Wire + High-Risk Country + Late-Night all triggered, escalate priority to Critical. "
            "Step 4: Contact cardholder verification if amount >$500. "
            "Step 5: Check for related alerts on same account_id (pattern fraud). "
            "Step 6: Block card if 2+ critical alerts on same account within 24h. "
            "Step 7: Document findings in investigation notes field. "
            "Response time SLA: Critical = 15 minutes, High = 1 hour."
        ),
    },
    {
        "id": "kb013",
        "title": "Money Laundering Typologies",
        "category": "fraud_pattern",
        "content": (
            "Anti-Money Laundering (AML) common typologies seen in transaction data: "
            "1. Layering: Multiple small transactions to crypto exchanges, then withdrawal to foreign accounts. "
            "2. Smurfing: Breaking large amounts into sub-$10K transactions across many accounts. "
            "3. Round-tripping: Money sent offshore, then returned as legitimate business income. "
            "4. Trade-based: Over/under-invoicing on import/export (not detectable in card data). "
            "5. Shell companies: Wire transfers to companies with no apparent business purpose. "
            "FraudShield flags Wire Transfer + Crypto Exchange as highest-risk merchant categories. "
            "SAR filing threshold: Suspicious activity over $5,000 requires reporting."
        ),
    },
    {
        "id": "kb014",
        "title": "False Positive Management",
        "category": "risk_framework",
        "content": (
            "Managing false positives is critical for customer experience. "
            "FraudShield's precision of ~19% means ~81% of flagged transactions are legitimate. "
            "Strategies to reduce false positives: "
            "1. Use composite score (requires all signals, not just ML) to filter. "
            "2. Set threshold higher (e.g., 60% instead of 40%) for automatic blocking. "
            "3. Use soft declines with 3DS challenge instead of hard blocks. "
            "4. Whitelist known-good merchants and account patterns. "
            "5. Implement feedback loop: resolved=legitimate should retrain model. "
            "Balance: 1 missed fraud costs ~$5K on average; 1 false positive costs ~$10 in support + churn risk."
        ),
    },
    {
        "id": "kb015",
        "title": "Card-Not-Present (CNP) Fraud",
        "category": "fraud_pattern",
        "content": (
            "Card-not-present fraud occurs in online transactions where physical card isn't required. "
            "Indicators: Online Retail merchant category with high amount, transaction from country "
            "different from card issuance country, new shipping address, fast checkout (bot behavior), "
            "multiple failed attempts before success. "
            "FraudShield detects Online Retail transactions exceeding $800 threshold as amount anomaly. "
            "3DS (3D Secure) authentication shifts liability to issuer, not merchant. "
            "Velocity check: >3 Online Retail transactions in 1 hour from same account is high risk."
        ),
    },
    {
        "id": "kb016",
        "title": "Fraud Analytics Dashboard Guide",
        "category": "investigation",
        "content": (
            "FraudShield Analytics page provides: "
            "Trend View: Daily fraud vs. legitimate counts (configurable 7-90 day window). "
            "Category Analysis: Bar chart of fraud rate per merchant category — Crypto Exchange and Wire Transfer highest. "
            "Hourly Distribution: Fraud peaks at 01:00-03:00 UTC (late-night signal), trough at 10:00-14:00. "
            "Country Heatmap: Top 15 countries by fraud count — typically NG, UA, PK dominate. "
            "Model Performance: ROC-AUC curve, confusion matrix, feature importance bar chart. "
            "Use the day range selector (7d, 14d, 30d, 90d) to identify seasonal patterns."
        ),
    },
    {
        "id": "kb017",
        "title": "Investigation Priority Matrix",
        "category": "investigation",
        "content": (
            "Investigation priority assignment guide: "
            "Critical: risk_score ≥70 AND amount >$1,000 AND (crypto OR wire OR high-risk country). "
            "High: risk_score ≥50 AND (multiple signals triggered OR account has prior fraud). "
            "Medium: risk_score 30-49 OR single high-risk signal with normal amount. "
            "Low: risk_score <30, investigate only if pattern emerges across multiple low-risk transactions. "
            "Assignment: Critical → Senior Analyst; High → Analyst; Medium → Junior Analyst; Low → Queue. "
            "Escalation triggers: no response in SLA window, amount >$10,000, involves minors or elderly."
        ),
    },
    {
        "id": "kb018",
        "title": "FATF High-Risk Jurisdictions 2024",
        "category": "regulation",
        "content": (
            "Financial Action Task Force (FATF) 2024 high-risk and monitored jurisdictions: "
            "Black List (call for action): North Korea, Iran, Myanmar. "
            "Grey List (increased monitoring): Bulgaria, Cameroon, Côte d'Ivoire, Croatia, DR Congo, "
            "Haiti, Kenya, Mali, Monaco, Mozambique, Namibia, Nigeria, Philippines, South Africa, Syria, "
            "Tanzania, Venezuela, Vietnam, Yemen. "
            "FraudShield's country risk tiers incorporate FATF classifications. Nigeria (NG), "
            "Vietnam (VN), Philippines (PH), and Kenya (KE) appear in both FATF grey list and "
            "FraudShield tier 3-4 risk categories."
        ),
    },
    {
        "id": "kb019",
        "title": "Declined Transaction Analysis",
        "category": "fraud_pattern",
        "content": (
            "Declined transactions are a 45-point risk signal (0.6x weight) in FraudShield. "
            "Why declines indicate fraud risk: Fraudsters test stolen cards with small amounts first. "
            "If declined, they try different amounts or merchants. Pattern to watch: "
            "3+ declines on same account in 10 minutes → card testing attack. "
            "Decline reason codes: 51 (insufficient funds — low risk), 14 (invalid card number — high risk), "
            "41 (lost card — critical), 43 (stolen card — critical), 59 (suspected fraud — already flagged). "
            "Analysts: Filter Transactions by status=declined and sort by risk_score to find card testers."
        ),
    },
    {
        "id": "kb020",
        "title": "Synthetic Dataset — Training Data Notes",
        "category": "model_info",
        "content": (
            "FraudShield is trained on 10,000 synthetic transactions generated with the Faker library. "
            "Dataset characteristics: 6.7% fraud rate (enriched for training), 15 merchant categories, "
            "4 card brands (VISA 45%, MC 30%, AMEX 15%, DISC 10%), 20+ countries, "
            "date range: approximately 3 months of transaction history. "
            "Fraud labeling: transactions are labeled is_fraud=True based on merchant risk profile, "
            "country risk tier, time of day, and amount anomaly — matching real-world fraud patterns. "
            "The model learns from these patterns and generalizes to unseen transactions. "
            "Production deployment would use real labeled transaction data from payment processor feeds."
        ),
    },
]
