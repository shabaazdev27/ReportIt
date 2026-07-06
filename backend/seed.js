const { Firestore } = require('@google-cloud/firestore');
const { BigQuery } = require('@google-cloud/bigquery');

const PROJECT_ID = 'reduce-carbon-footprint-613b1';

// Initialize native SDK clients
const db = new Firestore({ projectId: PROJECT_ID });
const bigqueryClient = new BigQuery({ projectId: PROJECT_ID });

async function clearFirestore() {
  try {
    const collectionRef = db.collection('tickets');
    const snapshot = await collectionRef.get();
    console.log(`Deleting ${snapshot.size} existing tickets from Firestore...`);
    if (snapshot.empty) return;
    const batch = db.batch();
    snapshot.forEach(doc => {
      batch.delete(doc.ref);
    });
    await batch.commit();
  } catch (err) {
    console.log("No documents to delete or collection does not exist:", err.message);
  }
}

async function clearBigQuery() {
  try {
    try {
      const alterQuery = `
        ALTER TABLE reportit.tickets 
        ADD COLUMN IF NOT EXISTS country STRING,
        ADD COLUMN IF NOT EXISTS state STRING,
        ADD COLUMN IF NOT EXISTS city STRING
      `;
      await bigqueryClient.query({ query: alterQuery, useLegacySql: false });
      console.log("BigQuery tickets table altered (added country/state/city).");
    } catch(e) {
      console.log("Alter table failed or columns exist:", e.message);
    }
    
    const query = 'DELETE FROM reportit.tickets WHERE 1=1';
    await bigqueryClient.query({ query, useLegacySql: false });
    console.log("BigQuery tickets table cleared.");
  } catch (err) {
    console.log("BigQuery clear failed or table doesn't exist:", err.message);
  }
}

async function seedData() {
  try {
    console.log("Clearing databases...");
    await clearBigQuery();
    await clearFirestore();

    console.log("Generating seed tickets...");
    const now = new Date();
    
    // Seed list
    const seedTickets = [
      // Ward A General Issues
      {
        id: 'seed-id-1',
        category: 'garbage',
        severity: 'minor',
        status: 'resolved',
        description: 'Large pile of cardboard boxes blocking the sidewalk in front of the post office.',
        ai_summary: 'Cardboard boxes blocking sidewalk',
        ai_confidence: 0.94,
        ward: 'Ward A',
        created_offset_days: 5,
        resolve_offset_days: 4,
        image_url: '/images/garbage_india.png',
      },
      {
        id: 'seed-id-2',
        category: 'streetlight',
        severity: 'major',
        status: 'assigned',
        description: 'Broken lamp post outside 458 Broadway. It is flickering constantly and making a loud buzzing noise.',
        ai_summary: 'Buzzing and flickering lamp post',
        ai_confidence: 0.89,
        ward: 'Ward A',
        created_offset_days: 4,
        image_url: '/images/streetlight_india.png',
      },
      // Ward B - Anomaly Pothole Spike (5 potholes in the last 2 days)
      {
        id: 'seed-id-3',
        category: 'pothole',
        severity: 'major',
        status: 'submitted',
        description: 'Deep pothole on Main St intersection. Cars are swerving to avoid it.',
        ai_summary: 'Deep pothole on Main St',
        ai_confidence: 0.98,
        ward: 'Ward B',
        created_offset_days: 1,
        image_url: '/images/pothole_india.png',
      },
      {
        id: 'seed-id-4',
        category: 'pothole',
        severity: 'minor',
        status: 'submitted',
        description: 'Small pothole forming in the bicycle lane on 3rd Ave.',
        ai_summary: 'Pothole in bike lane',
        ai_confidence: 0.91,
        ward: 'Ward B',
        created_offset_days: 1,
      },
      {
        id: 'seed-id-5',
        category: 'pothole',
        severity: 'hazardous',
        status: 'in_progress',
        description: 'Dangerous double pothole on Oak Street causing tire punctures.',
        ai_summary: 'Dangerous pothole on Oak St',
        ai_confidence: 0.97,
        ward: 'Ward B',
        created_offset_days: 0.5,
      },
      {
        id: 'seed-id-6',
        category: 'pothole',
        severity: 'major',
        status: 'submitted',
        description: 'Large asphalt erosion near school crosswalk on Pine Rd.',
        ai_summary: 'Asphalt erosion near crosswalk',
        ai_confidence: 0.88,
        ward: 'Ward B',
        created_offset_days: 0.2,
      },
      {
        id: 'seed-id-7',
        category: 'pothole',
        severity: 'minor',
        status: 'resolved',
        description: 'Minor pothole in the parking lot of the public library.',
        ai_summary: 'Library parking lot pothole',
        ai_confidence: 0.95,
        ward: 'Ward B',
        created_offset_days: 4,
        resolve_offset_days: 3,
      },
      // Ward C Water Leaks
      {
        id: 'seed-id-8',
        category: 'water_leak',
        severity: 'hazardous',
        status: 'in_progress',
        description: 'Water main burst on Industrial Blvd. Sidewalk is flooded and water is running into local warehouses.',
        ai_summary: 'Water main burst on Industrial Blvd',
        ai_confidence: 0.99,
        ward: 'Ward C',
        created_offset_days: 2,
        image_url: '/images/water_leak_india.png',
      },
      {
        id: 'seed-id-9',
        category: 'water_leak',
        severity: 'minor',
        status: 'resolved',
        description: 'Slow leak from a fire hydrant sprinkler capping.',
        ai_summary: 'Slow fire hydrant leak',
        ai_confidence: 0.92,
        ward: 'Ward C',
        created_offset_days: 3,
        resolve_offset_days: 2,
      },
      // Ward D general
      {
        id: 'seed-id-10',
        category: 'garbage',
        severity: 'major',
        status: 'escalated', // SLA was 24h, created 3 days ago and not resolved -> escalated!
        description: 'Illegal dumping of construction waste in the reserve area. Asbestos warning signs are visible.',
        ai_summary: 'Illegal construction waste dumping',
        ai_confidence: 0.96,
        ward: 'Ward D',
        created_offset_days: 3,
        image_url: '/images/garbage_india.png',
      },
    ];

    for (const t of seedTickets) {
      const created_at = new Date(now.getTime() - t.created_offset_days * 24 * 60 * 60 * 1000);
      const slaHours = t.category === 'water_leak' ? 12 : t.category === 'garbage' ? 24 : t.category === 'pothole' ? 48 : 72;
      const sla_deadline = new Date(created_at.getTime() + slaHours * 60 * 60 * 1000);
      
      let resolved_at_str = '';
      if (t.resolve_offset_days !== undefined) {
        resolved_at_str = new Date(now.getTime() - t.resolve_offset_days * 24 * 60 * 60 * 1000).toISOString();
      }

      const fullTicket = {
        id: t.id,
        citizen_id: 'anonymous_citizen',
        category: t.category,
        severity: t.severity,
        status: t.status,
        description: t.description,
        ai_summary: t.ai_summary,
        ai_confidence: t.ai_confidence,
        image_url: t.image_url || '',
        audio_url: '',
        latitude: 19.0760 + (Math.random() - 0.5) * 0.02,
        longitude: 72.8777 + (Math.random() - 0.5) * 0.02,
        ward: t.ward,
        country: 'India',
        state: 'Maharashtra',
        city: 'Mumbai',
        created_at: created_at.toISOString(),
        sla_deadline: sla_deadline.toISOString(),
        resolved_at: resolved_at_str,
        escalation_level: t.status === 'escalated' ? 1 : 0
      };

      // Write to Firestore via Native SDK
      await db.collection('tickets').doc(t.id).set(fullTicket);

      // Write to BigQuery via native parameterized insert to prevent SQL injection
      const query = `
        INSERT INTO reportit.tickets 
        (id, category, severity, status, description, ai_summary, ai_confidence, image_url, audio_url, latitude, longitude, ward, country, state, city, created_at, sla_deadline, resolved_at, escalation_level)
        VALUES (
          @id, 
          @category, 
          @severity, 
          @status, 
          @description, 
          @ai_summary, 
          @ai_confidence, 
          @image_url, 
          @audio_url, 
          @latitude, 
          @longitude, 
          @ward, 
          @country,
          @state,
          @city,
          TIMESTAMP(@created_at), 
          TIMESTAMP(@sla_deadline), 
          ${resolved_at_str ? `TIMESTAMP(@resolved_at)` : 'NULL'}, 
          @escalation_level
        )
      `;
      const params = {
        id: fullTicket.id,
        category: fullTicket.category,
        severity: fullTicket.severity,
        status: fullTicket.status,
        description: fullTicket.description,
        ai_summary: fullTicket.ai_summary,
        ai_confidence: fullTicket.ai_confidence,
        image_url: fullTicket.image_url,
        audio_url: fullTicket.audio_url,
        latitude: fullTicket.latitude,
        longitude: fullTicket.longitude,
        ward: fullTicket.ward,
        country: fullTicket.country,
        state: fullTicket.state,
        city: fullTicket.city,
        created_at: fullTicket.created_at,
        sla_deadline: fullTicket.sla_deadline,
        escalation_level: fullTicket.escalation_level
      };
      if (resolved_at_str) {
        params.resolved_at = resolved_at_str;
      }

      await bigqueryClient.query({ query, params });
      console.log(`Seeded ticket: ${t.id}`);
    }

    console.log("Database seeded successfully with 10 tickets.");
  } catch (error) {
    console.error("Error seeding database:", error);
  }
}

seedData();
