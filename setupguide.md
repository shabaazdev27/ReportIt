# ReportIt - Setup Guide 🛠️

This setup guide provides step-by-step instructions for running the ReportIt Civic Intelligence Platform locally and connecting it to Google Cloud Platform services (Vertex AI, Firestore Native DB, and BigQuery).

---

## 📋 Prerequisites

Before running the application, ensure you have the following installed on your system:
1. **Node.js** (v18.x or higher) and **npm** (v9.x or higher).
2. **Google Cloud SDK (gcloud CLI)**:
   - Download & Install: [GCP SDK Installation Guide](https://cloud.google.com/sdk/docs/install)
   - Initialize and log in:
     ```bash
     gcloud init
     gcloud auth login
     ```
3. **Active Access** to GCP Project ID: `reduce-carbon-footprint-613b1`

---

## ☁️ Google Cloud Platform Configuration

ReportIt relies on local environment credentials for Google Cloud. No JSON service account key files are required.

### 1. Enable Vertex AI & Firestore REST APIs
Ensure the following APIs are enabled in your Google Cloud Project:
- **Vertex AI API**: `aiplatform.googleapis.com`
- **Cloud Firestore API**: `firestore.googleapis.com`

### 2. Firestore Native Database Setup
- Set up Firestore in your GCP project using **Native Mode** (instead of Datastore mode).
- Create a collection named `tickets`. (Firestore will auto-create this upon your first ticket submission or seeding).

### 3. BigQuery Dataset & Table Setup
ReportIt uses standard BigQuery queries for analytics and anomaly detection. 
- Create a dataset named `reportit` inside project `reduce-carbon-footprint-613b1`.
- Run the following DDL statement in the BigQuery console (or let the seed script populate it) to create the `tickets` table:

```sql
CREATE OR REPLACE TABLE `reduce-carbon-footprint-613b1.reportit.tickets` (
  id STRING,
  category STRING,
  severity STRING,
  status STRING,
  description STRING,
  ai_summary STRING,
  ai_confidence FLOAT64,
  image_url STRING,
  audio_url STRING,
  latitude FLOAT64,
  longitude FLOAT64,
  ward STRING,
  created_at TIMESTAMP,
  sla_deadline TIMESTAMP,
  resolved_at TIMESTAMP,
  escalation_level INT64
);
```

---

## 🚀 Installation & Local Launch

### Step 1: Install Dependencies
Run the install command in the workspace root directory to download dependencies for the root, backend, and frontend directories:
```bash
npm run install:all
```

### Step 2: Seed the Databases (Firestore and BigQuery)
ReportIt includes a database seeding script that clears existing values and inserts 10 sample tickets with simulated coordinates, SLA deadlines, categories, and escalation status.
```bash
node backend/seed.js
```
*Note: Make sure your `gcloud CLI` is authenticated before running this step.*

### Step 3: Run the Automated Unit Tests
To verify Firestore mapping helpers, SLA target periods, and active Google Cloud environment sessions, run the backend unit test suite:
```bash
npm test
```
All tests should pass successfully:
```text
Running backend unit tests...
Testing SLA calculations...
SLA calculations OK!
Testing Firestore fields mapping...
Firestore fields mapping OK!
Testing Google Cloud integration permissions...
OAuth token verification OK!
Testing BigQuery CLI connection...
BigQuery CLI connection OK!
All unit tests passed successfully!
```

### Step 4: Run the Application
Spin up both the Express backend server (port 5000) and the Vite frontend application (port 5173) concurrently:
```bash
npm run dev
```

### Step 5: Open in Browser
Open your browser and navigate to:
```text
http://localhost:5173/
```
From here, you can switch between three dashboards:
- **Citizen Portal**: Enter issues, attach simulated photos, trigger live Gemini pre-triage AI, and submit reports.
- **Department Official Dashboard**: Manage tickets across Submitted, Assigned, In Progress, Resolved, and Escalated stages, and manually trigger SLA checks.
- **City Administrator Panel**: View BigQuery real-time distributions, check for z-score statistics anomalies, and chat with your database using natural language.
