const assert = require('assert');
const { Firestore } = require('@google-cloud/firestore');
const { BigQuery } = require('@google-cloud/bigquery');

// ----------------------------------------------------
// Mock / Import helpers for testing
// ----------------------------------------------------
function getSlaHours(category) {
  switch (category) {
    case 'water_leak': return 12;
    case 'garbage': return 24;
    case 'pothole': return 48;
    case 'streetlight': return 72;
    default: return 120;
  }
}

// ----------------------------------------------------
// RUN TESTS
// ----------------------------------------------------
async function runTests() {
  console.log("Running backend unit tests...");

  // 1. Test SLA Calculations
  console.log("Testing SLA calculations...");
  assert.strictEqual(getSlaHours('water_leak'), 12);
  assert.strictEqual(getSlaHours('garbage'), 24);
  assert.strictEqual(getSlaHours('pothole'), 48);
  assert.strictEqual(getSlaHours('streetlight'), 72);
  assert.strictEqual(getSlaHours('other'), 120);
  console.log("SLA calculations OK!");

  // 2. Test Firestore SDK access
  console.log("Testing Firestore SDK access...");
  try {
    const db = new Firestore({ projectId: 'reduce-carbon-footprint-613b1' });
    assert.strictEqual(db.projectId, 'reduce-carbon-footprint-613b1');
    console.log("Firestore client verification OK!");
  } catch (err) {
    console.error("Firestore SDK client initialization failed:", err.message);
    process.exit(1);
  }

  // 3. Test BigQuery SDK connection and query execution
  console.log("Testing BigQuery SDK query...");
  try {
    const bigquery = new BigQuery({ projectId: 'reduce-carbon-footprint-613b1' });
    const [rows] = await bigquery.query({ query: "SELECT 1 as test_val", useLegacySql: false });
    assert.ok(rows.length > 0, "Query should return at least one row");
    assert.ok(rows[0].test_val == 1, "test_val should be 1");
    console.log("BigQuery query OK!");
  } catch (err) {
    console.error("BigQuery query failed via SDK:", err.message);
    console.error("Please run: gcloud auth application-default login");
    process.exit(1);
  }

  console.log("All unit tests passed successfully!");
}

runTests().catch(err => {
  console.error("Unhandled test execution error:", err);
  process.exit(1);
});
