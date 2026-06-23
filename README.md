# ReportIt 🏛️
### AI-Powered Civic Issue Reporter & Auto-Resolver (Decision Intelligence Platform)

ReportIt is a next-generation, high-performance civic intelligence platform designed to bridge the gap between citizens, department officials, and city administrators. By leveraging cutting-edge Google Cloud AI models and analytical services, ReportIt automates the triaging, SLA tracking, and statistical reporting of civic issues like potholes, water leaks, illegal garbage dumping, and street light outages.

---

## 🌟 Chosen Vertical: Smart, Dynamic Civic Assistant

The application is built around the **Civic Intelligence & Urban Management** vertical. It targets three user personas:
1. **The Citizen**: Reports issues using rich descriptions, simulated voice inputs, and photos. Receives instant feedback via live AI pre-triage.
2. **The Department Official**: Manages a dynamic, color-coded Kanban board of active tickets, views explainable AI classification reasoning, and updates issue status.
3. **The City Administrator**: Monitors proactive z-score statistical anomalies (overdue spikes), analyzes ward-level distribution of issues, and queries the dataset using a natural language interface (NL-to-SQL).

---

## 🏗️ Architecture Overview

The system utilizes a decoupled **Monorepo** structure:
- **Frontend**: A premium React application built with TypeScript and Vite. It features a responsive layout with modern glassmorphism styling, curated Outfit typography, and subtle micro-animations (e.g., pulse indicators for escalated tickets).
- **Backend**: An Express.js Node server acting as a secure orchestrator. It interacts with Google Cloud resources and performs business logic (such as SLA computations and SLA-breach escalations).
- **Google Cloud Services (100% Integration)**:
  - **Vertex AI (Gemini 2.5 Flash)**: Handled for (1) Multimodal classification and severity categorization of user reports, and (2) Natural Language translation to SQL queries for analytics.
  - **Firestore (Native mode)**: Serves as the real-time operational transactional database.
  - **BigQuery**: Used as the analytical data warehouse. Real-time data syncs from Firestore to BigQuery, enabling SQL analytics, historical tracking, and ML-driven statistical calculations.

### System Architecture Diagram
```mermaid
graph TD
    %% User Interfaces
    Sub1[Citizen Portal] -->|POST /api/classify| BE[Express Backend]
    Sub1 -->|POST /api/tickets| BE
    Sub2[Official Kanban Board] -->|PATCH /api/tickets/:id| BE
    Sub2 -->|POST /check-escalations| BE
    Sub3[Admin Analytics Panel] -->|POST /api/analytics/nl-query| BE
    Sub3 -->|GET /api/analytics/trends & anomalies| BE

    %% Backend Orchestrator & Integrations
    BE -->|gcloud auth print-access-token| OAuth[Google Cloud IAM]
    BE -->|Vertex AI API| Gemini[Gemini 2.5 Flash]
    BE -->|REST API| Firestore[(Firestore Native DB)]
    BE -->|bq query CLI| BigQuery[(BigQuery Data Warehouse)]

    %% Data Pipeline Sync
    Firestore -.->|Real-time Ingestion Sync| BigQuery
```

---

## ⚙️ How the Solution Works

### 1. Live AI Pre-Triage & Categorization
When a citizen enters a text description or simulates a voice report, Gemini 2.5 Flash is invoked to analyze the description and attached image (multimodal input). It returns structured JSON including:
- **Category**: Classifies the issue as `pothole`, `water_leak`, `garbage`, `streetlight`, or `other`.
- **Severity**: Determines the urgency (`minor`, `major`, `hazardous`).
- **AI Summary**: Generates a clear 1-sentence headline.
- **AI Confidence**: Calculates a confidence score (0.0 to 1.0).
- **Explainable Reasoning**: Explains why the issue was categorized this way (e.g., "The user mentions swerving to avoid the pothole, indicating a major traffic hazard.").

### 2. Operational Storage & Real-Time Sync
Upon ticket submission:
- The ticket is written to **Firestore** using the Native Document REST API, which acts as the transactional system of record.
- The ticket is simultaneously synced to **BigQuery** using secure INSERT statements, ensuring the analytical dashboard has immediate access to new data.
- **SLA Calculation**: Default SLA durations are computed dynamically based on the category:
  - `water_leak`: 12 Hours
  - `garbage`: 24 Hours
  - `pothole`: 48 Hours
  - `streetlight`: 72 Hours
  - `other`: 120 Hours

### 3. Overdue Escalations
Department officials can trigger an **SLA Escalate Check**. The backend reviews active tickets, compares the current time with the computed `sla_deadline`, and transitions overdue tickets to `escalated` status (updating both Firestore and BigQuery).

### 4. Proactive Anomaly Detection & Trends
Administrators view real-time BigQuery metrics (total counts, unresolved tickets, ward distributions). The backend executes a rolling 3-day z-score query in BigQuery to detect sudden spikes in civic issues by ward:
$$z = \frac{recent\_count - historical\_avg}{stddev}$$
If the z-score exceeds 1.5, a "hazardous spike" alert is raised, enabling proactive city interventions.

### 5. NL-to-SQL Chat with Data
Administrators can ask questions in natural language. Gemini 2.5 Flash acts as a semantic SQL translator, generating read-only BigQuery standard SQL, executing it against the `reportit.tickets` table, and providing a summarized narrative explanation of the output.

---

## 🛠️ Design & Engineering Quality

### 💎 Design Aesthetics
- **Rich Aesthetics**: Visuals are styled with a sleek dark mode, deep space background, glassmorphic panels (`backdrop-filter`), vibrant color accents (purple and cyan gradients), and responsive layouts.
- **Interactive Elements**: Features smooth hover states, real-time spinners, Kanban details overlays, and blinking warning borders for escalated items.
- **Curated Typography**: Uses Google Fonts' **Outfit** for clean, readable layout structures.

### 🔒 Security Principles
- **Credential Safety**: No API keys or Google Cloud JSON service account keys are stored in the codebase. The backend uses the **Google Cloud SDK credentials** helper (`gcloud auth print-access-token`) directly, ensuring it inherits secure IAM credentials from the running environment.
- **Injection Prevention**: Input escaping is used for all SQL queries constructed by the backend, ensuring robustness against SQL injection.
- **Read-Only Enforcements**: The Vertex AI NL-to-SQL translator system prompt enforces read-only query generation.

### ⚡ Efficiency & Optimization
- **Optimal Resource Allocation**: Reuses OAuth access tokens within individual requests and utilizes lightweight, lightning-fast REST calls for Firestore rather than heavy administrative SDK payloads.
- **Z-Score Windowing**: The anomaly detection query uses window functions and rolling CTEs directly inside BigQuery, offloading standard deviation and average calculations from Node.js memory.

### 🧪 Comprehensive Testing
- **Unit Testing Suite**: Includes `backend/test.js` validating:
  - Dynamic SLA deadline calculations.
  - Bidirectional Firestore object mapping.
  - Active Google Cloud CLI login verification.
  - Local BigQuery query execution.

### ♿ Accessibility & Usability
- **Semantic HTML**: Standard landmarks (`<header>`, `<main>`, `<footer>`, `<form>`, `<select>`) are structured cleanly.
- **Simulations**: Integrated simulated GPS locators and voice-to-text triggers ensure usability in local development environments.
- **Clear Contrast**: Uses standard CSS variables with high-contrast text ratios for comfortable reading on dark backdrops.

---

## 📖 Setup Guide

Please refer to the detailed [setupguide.md](file:///c:/Users/Engineer/Documents/ReportIt/setupguide.md) at the root level for step-by-step instructions on environment setup, seeding, and execution.
