const express = require('express');
const cors = require('cors');
const path = require('path');
const { Firestore } = require('@google-cloud/firestore');
const { BigQuery } = require('@google-cloud/bigquery');
const { VertexAI } = require('@google-cloud/vertexai');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' })); // support base64 images

// Helper: Extract email from authorization header (real Google JWT or simulated)
function getEmailFromAuthHeader(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return 'anonymous_citizen';
  }
  const token = authHeader.substring(7);
  
  // 1. Check if it's a simulated mock token
  if (token.startsWith('mock-google-token-')) {
    try {
      const parts = token.split('-');
      const base64Email = token.includes('-register-') ? parts[4] : parts[3];
      if (base64Email) {
        return Buffer.from(base64Email, 'base64').toString('ascii');
      }
    } catch (e) {
      console.error('Failed to parse mock google token:', e.message);
    }
    return 'anonymous_citizen';
  }

  // 2. Otherwise assume real Google JWT token
  try {
    const base64Url = token.split('.')[1];
    if (base64Url) {
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = Buffer.from(base64, 'base64').toString('ascii');
      const payload = JSON.parse(jsonPayload);
      if (payload && payload.email) {
        return payload.email;
      }
    }
  } catch (e) {
    console.error('Failed to decode JWT token:', e.message);
  }
  
  return 'anonymous_citizen';
}

const PROJECT_ID = 'reduce-carbon-footprint-613b1';

// Initialize native Google Cloud Client SDKs
const db = new Firestore({ projectId: PROJECT_ID });
const bigqueryClient = new BigQuery({ projectId: PROJECT_ID });
const vertexAI = new VertexAI({ project: PROJECT_ID, location: 'us-central1' });
const model = vertexAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

// Helper: Run BigQuery Query via native SDK
async function runBigQuery(sql) {
  try {
    const [rows] = await bigqueryClient.query({ query: sql, useLegacySql: false });
    return rows;
  } catch (err) {
    console.error('BigQuery execution error for SQL:', sql);
    console.error(err.message);
    throw new Error(`BigQuery query failed: ${err.message}`);
  }
}

// Helper: Calculate SLA hours based on category
function getSlaHours(category) {
  switch (category) {
    case 'water_leak': return 12;     // Flooding, hazard
    case 'garbage': return 24;        // Health hazard
    case 'pothole': return 48;        // Road hazard
    case 'streetlight': return 72;    // Safety issue
    default: return 120;              // General/other
  }
}

// Helper: Call Vertex AI Gemini via Native SDK
async function callGemini(prompt, systemInstruction = '', responseJson = false) {
  try {
    const config = {};
    if (responseJson) {
      config.responseMimeType = "application/json";
    }
    
    const requestParts = [{ text: prompt }];
    
    const payload = {
      contents: [{ role: 'user', parts: requestParts }],
      generationConfig: config
    };

    if (systemInstruction) {
      payload.systemInstruction = {
        parts: [{ text: systemInstruction }]
      };
    }

    const response = await model.generateContent(payload);
    const textResult = response.response.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!textResult) throw new Error('Empty response from Gemini.');
    return textResult;
  } catch (err) {
    console.error('Gemini API Error:', err);
    throw err;
  }
}

// Helper: Call Gemini with Multimodal Image input via Native SDK
async function callGeminiMultimodal(textPrompt, imageBase64, imageMimeType) {
  try {
    const payload = {
      contents: [
        {
          role: "user",
          parts: [
            { text: textPrompt },
            {
              inlineData: {
                mimeType: imageMimeType,
                data: imageBase64
              }
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json"
      }
    };

    const response = await model.generateContent(payload);
    const textResult = response.response.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!textResult) throw new Error('Empty response from Gemini.');
    return textResult;
  } catch (err) {
    console.error('Gemini Multimodal API Error:', err);
    throw err;
  }
}

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

// 1. AI Classification Route
app.post('/api/classify', async (req, res) => {
  const { description, image, imageMime, voiceText } = req.body;
  
  const promptText = `Analyze the civic issue report below. Classify it into one of these categories: pothole, garbage, water_leak, streetlight, other.
Determine its severity: minor, major, hazardous.
Provide a concise 1-sentence summary (ai_summary) of the issue.
Rate your confidence (ai_confidence) from 0.0 to 1.0.
Provide an explainable reasoning (reasoning) for your classification in 1-2 sentences.

Output MUST be a JSON object matching this schema exactly:
{
  "category": "pothole | garbage | water_leak | streetlight | other",
  "severity": "minor | major | hazardous",
  "ai_summary": "string",
  "ai_confidence": number,
  "reasoning": "string"
}

User Report Description: "${description || voiceText || ''}"
${voiceText ? `(Note: This was transcribed from a voice recording: "${voiceText}")` : ''}`;

  try {
    let resultJsonString;
    if (image && imageMime) {
      resultJsonString = await callGeminiMultimodal(promptText, image, imageMime);
    } else {
      resultJsonString = await callGemini(promptText, '', true);
    }
    const result = JSON.parse(resultJsonString);
    res.json(result);
  } catch (error) {
    console.error('Classification error:', error);
    res.status(500).json({ error: error.message });
  }
});

// 2. Create Ticket Route
app.post('/api/tickets', async (req, res) => {
  const ticket = req.body;
  const citizenEmail = getEmailFromAuthHeader(req.headers.authorization);

  // Set default values and compute SLA
  const id = ticket.id || require('crypto').randomUUID();
  const created_at = new Date();
  const slaHours = getSlaHours(ticket.category);
  const sla_deadline = new Date(created_at.getTime() + slaHours * 60 * 60 * 1000);

  const fullTicket = {
    id,
    citizen_id: citizenEmail !== 'anonymous_citizen' ? citizenEmail : (ticket.citizen_id || 'anonymous_citizen'),
    category: ticket.category || 'other',
    severity: ticket.severity || 'minor',
    status: 'submitted',
    description: ticket.description || '',
    ai_summary: ticket.ai_summary || '',
    ai_confidence: ticket.ai_confidence || 1.0,
    image_url: ticket.image_url || '',
    audio_url: ticket.audio_url || '',
    latitude: ticket.latitude || 0.0,
    longitude: ticket.longitude || 0.0,
    ward: ticket.ward || 'Ward General',
    country: ticket.country || 'Unknown',
    state: ticket.state || 'Unknown',
    city: ticket.city || 'Unknown',
    created_at: created_at.toISOString(),
    sla_deadline: sla_deadline.toISOString(),
    resolved_at: '',
    escalation_level: 0
  };

  try {
    // Write to Firestore via Native SDK
    await db.collection('tickets').doc(id).set(fullTicket);

    // Insert into BigQuery via Native SDK (using parameterized query or standard insertion to avoid SQL injection)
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
        NULL, 
        0
      )
    `;
    const options = {
      query: query,
      params: {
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
        sla_deadline: fullTicket.sla_deadline
      }
    };
    await bigqueryClient.query(options);

    res.status(201).json(fullTicket);
  } catch (error) {
    console.error('Error creating ticket:', error);
    res.status(500).json({ error: error.message });
  }
});

// 3. Fetch Tickets Route
app.get('/api/tickets', async (req, res) => {
  try {
    // Fetch from Firestore via Native SDK
    const snapshot = await db.collection('tickets').limit(100).get();
    const tickets = [];
    snapshot.forEach(doc => {
      tickets.push({ id: doc.id, ...doc.data() });
    });
    
    // Sort tickets by created_at descending
    tickets.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    res.json(tickets);
  } catch (error) {
    console.error('Error listing tickets:', error);
    res.status(500).json({ error: error.message });
  }
});

// 4. Update Ticket Status Route
app.patch('/api/tickets/:id', async (req, res) => {
  const { id } = req.params;
  const { status, escalation_level } = req.body;

  try {
    // 1. Fetch current ticket from Firestore using Native SDK
    const docRef = db.collection('tickets').doc(id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      return res.status(404).json({ error: `Ticket ${id} not found in Firestore.` });
    }
    const ticketData = { id: docSnap.id, ...docSnap.data() };

    // 2. Update field values
    ticketData.status = status;
    if (escalation_level !== undefined) {
      ticketData.escalation_level = escalation_level;
    }
    if (status === 'resolved') {
      ticketData.resolved_at = new Date().toISOString();
    } else {
      ticketData.resolved_at = '';
    }

    // 3. Write update back to Firestore using Native SDK
    await docRef.update({
      status: ticketData.status,
      resolved_at: ticketData.resolved_at,
      escalation_level: ticketData.escalation_level
    });

    // 4. Sync update to BigQuery via Parameterized Query
    let bqSql;
    let params;
    if (status === 'resolved') {
      bqSql = `UPDATE reportit.tickets SET status = @status, resolved_at = TIMESTAMP(@resolved_at) WHERE id = @id`;
      params = { status: ticketData.status, resolved_at: ticketData.resolved_at, id };
    } else {
      bqSql = `UPDATE reportit.tickets SET status = @status, escalation_level = @escalation_level, resolved_at = NULL WHERE id = @id`;
      params = { status: ticketData.status, escalation_level: ticketData.escalation_level, id };
    }
    await bigqueryClient.query({ query: bqSql, params });

    res.json(ticketData);
  } catch (error) {
    console.error('Error updating ticket:', error);
    res.status(500).json({ error: error.message });
  }
});

// Delete Ticket Route
app.delete('/api/tickets/:id', async (req, res) => {
  const { id } = req.params;
  try {
    // Delete from Firestore
    await db.collection('tickets').doc(id).delete();
    // Delete from BigQuery
    const bqSql = `DELETE FROM reportit.tickets WHERE id = @id`;
    await bigqueryClient.query({ query: bqSql, params: { id } });
    res.json({ message: 'Ticket deleted successfully' });
  } catch (error) {
    console.error('Error deleting ticket:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update Ticket Route
app.put('/api/tickets/:id', async (req, res) => {
  const { id } = req.params;
  const ticket = req.body;
  try {
    const docRef = db.collection('tickets').doc(id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      return res.status(404).json({ error: `Ticket ${id} not found in Firestore.` });
    }
    const existing = docSnap.data();

    // Update fields
    const updatedTicket = {
      ...existing,
      description: ticket.description || existing.description,
      ward: ticket.ward || existing.ward,
      country: ticket.country || existing.country,
      state: ticket.state || existing.state,
      city: ticket.city || existing.city,
      latitude: ticket.latitude || existing.latitude,
      longitude: ticket.longitude || existing.longitude,
      category: ticket.category || existing.category,
      severity: ticket.severity || existing.severity,
      ai_summary: ticket.ai_summary || existing.ai_summary,
      ai_confidence: ticket.ai_confidence || existing.ai_confidence,
    };

    if (ticket.image_url !== undefined && ticket.image_url !== '') {
      updatedTicket.image_url = ticket.image_url;
    }

    // Firestore
    await docRef.update(updatedTicket);

    // BigQuery
    const bqSql = `
      UPDATE reportit.tickets 
      SET description = @description, ward = @ward, country = @country, state = @state, city = @city, 
          latitude = @latitude, longitude = @longitude, category = @category, severity = @severity, 
          ai_summary = @ai_summary, ai_confidence = @ai_confidence, image_url = @image_url
      WHERE id = @id
    `;
    const params = {
      description: updatedTicket.description,
      ward: updatedTicket.ward,
      country: updatedTicket.country,
      state: updatedTicket.state,
      city: updatedTicket.city,
      latitude: updatedTicket.latitude,
      longitude: updatedTicket.longitude,
      category: updatedTicket.category,
      severity: updatedTicket.severity,
      ai_summary: updatedTicket.ai_summary,
      ai_confidence: updatedTicket.ai_confidence,
      image_url: updatedTicket.image_url,
      id: id
    };
    await bigqueryClient.query({ query: bqSql, params });

    res.json(updatedTicket);
  } catch (error) {
    console.error('Error modifying ticket:', error);
    res.status(500).json({ error: error.message });
  }
});

// 5. Automated SLA Check & Escalation Route
app.post('/api/tickets/check-escalations', async (req, res) => {
  try {
    const snapshot = await db.collection('tickets').limit(100).get();
    const tickets = [];
    snapshot.forEach(doc => {
      tickets.push({ id: doc.id, ...doc.data() });
    });
    
    const now = new Date();
    const escalatedList = [];

    for (const ticket of tickets) {
      if (ticket.status !== 'resolved' && ticket.status !== 'escalated') {
        const deadline = new Date(ticket.sla_deadline);
        if (deadline < now) {
          // Escalating ticket
          ticket.status = 'escalated';
          ticket.escalation_level = (ticket.escalation_level || 0) + 1;
          
          // Update in Firestore
          await db.collection('tickets').doc(ticket.id).update({
            status: ticket.status,
            escalation_level: ticket.escalation_level
          });

          // Sync to BigQuery
          const bqSql = `UPDATE reportit.tickets SET status = 'escalated', escalation_level = @escalation_level WHERE id = @id`;
          await bigqueryClient.query({
            query: bqSql,
            params: { escalation_level: ticket.escalation_level, id: ticket.id }
          });

          escalatedList.push(ticket);
        }
      }
    }

    res.json({ checked: tickets.length, escalated: escalatedList.length, escalatedTickets: escalatedList });
  } catch (error) {
    console.error('SLA escalation check error:', error);
    res.status(500).json({ error: error.message });
  }
});

// 6. Analytics Trends Route (Queries BigQuery)
app.get('/api/analytics/trends', async (req, res) => {
  try {
    const categorySql = `SELECT category, COUNT(*) as count FROM reportit.tickets GROUP BY category`;
    const statusSql = `SELECT status, COUNT(*) as count FROM reportit.tickets GROUP BY status`;
    const wardSql = `SELECT ward, COUNT(*) as count FROM reportit.tickets GROUP BY ward ORDER BY count DESC`;
    const resTimeSql = `
      SELECT 
        category, 
        ROUND(AVG(TIMESTAMP_DIFF(resolved_at, created_at, HOUR)), 1) as avg_resolution_hours
      FROM reportit.tickets
      WHERE resolved_at IS NOT NULL
      GROUP BY category
    `;
    const timelineSql = `
      SELECT 
        FORMAT_TIMESTAMP('%m-%d', created_at) as date_label,
        COUNT(*) as count
      FROM reportit.tickets
      WHERE created_at >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 7 DAY)
      GROUP BY date_label
      ORDER BY MIN(created_at) ASC
    `;

    // Fetch queries in parallel for high efficiency!
    const [categoryRows, statusRows, wardRows, resTimeRows, timelineRows] = await Promise.all([
      runBigQuery(categorySql),
      runBigQuery(statusSql),
      runBigQuery(wardSql),
      runBigQuery(resTimeSql),
      runBigQuery(timelineSql)
    ]);

    res.json({
      category: categoryRows,
      status: statusRows,
      ward: wardRows,
      resolutionTime: resTimeRows,
      timeline: timelineRows
    });
  } catch (error) {
    console.error('Analytics trends error:', error);
    res.status(500).json({ error: error.message });
  }
});

// 7. Analytics Anomalies Route (Z-Score alert check)
app.get('/api/analytics/anomalies', async (req, res) => {
  try {
    const sql = `
      WITH daily_counts AS (
        SELECT 
          ward, 
          category, 
          DATE(created_at) as date_val, 
          COUNT(*) as ticket_count
        FROM reportit.tickets
        GROUP BY ward, category, date_val
      ),
      stats AS (
        SELECT 
          ward, 
          category, 
          AVG(ticket_count) as avg_count, 
          STDDEV(ticket_count) as stddev_count
        FROM daily_counts
        GROUP BY ward, category
      ),
      recent_counts AS (
        SELECT 
          ward, 
          category, 
          COUNT(*) as recent_count
        FROM reportit.tickets
        WHERE created_at >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 3 DAY)
        GROUP BY ward, category
      )
      SELECT 
        r.ward, 
        r.category, 
        r.recent_count,
        ROUND(s.avg_count, 2) as avg_count,
        ROUND(s.stddev_count, 2) as stddev_count,
        ROUND(CASE 
          WHEN s.stddev_count > 0 THEN (r.recent_count - s.avg_count) / s.stddev_count
          ELSE 0.0
        END, 2) as z_score
      FROM recent_counts r
      JOIN stats s ON r.ward = s.ward AND r.category = s.category
      ORDER BY z_score DESC
    `;
    const rows = await runBigQuery(sql);
    
    // Filter anomalies with z_score > 1.5 or custom triggers
    const alerts = rows.map((r, i) => ({
      id: `alert-${i}`,
      ward: r.ward,
      category: r.category,
      recent_count: parseInt(r.recent_count, 10),
      avg_count: parseFloat(r.avg_count),
      z_score: parseFloat(r.z_score),
      spike_percentage: r.avg_count > 0 ? Math.round(((r.recent_count - r.avg_count) / r.avg_count) * 100) : 100,
      detected_at: new Date().toISOString(),
      status: r.z_score > 1.5 ? 'hazardous_spike' : 'normal_warning'
    })).filter(a => a.z_score > 1.0 || a.recent_count > 3);

    res.json(alerts);
  } catch (error) {
    console.error('Anomaly check error:', error);
    res.status(500).json({ error: error.message });
  }
});

// 8. Admin NL to SQL Chat Route
app.post('/api/analytics/nl-query', async (req, res) => {
  const { question } = req.body;

  const systemInstruction = `You are a BigQuery SQL translator for the "ReportIt" civic issue database.
The database has a single table: \`reduce-carbon-footprint-613b1.reportit.tickets\`.

The schema of the tickets table is:
- id: STRING (UUID)
- category: STRING (one of: pothole, garbage, water_leak, streetlight, other)
- severity: STRING (one of: minor, major, hazardous)
- status: STRING (one of: submitted, assigned, in_progress, resolved, escalated)
- description: STRING (user report text)
- ai_summary: STRING (1-sentence AI summary)
- ai_confidence: FLOAT64 (0.0 to 1.0)
- image_url: STRING (url)
- audio_url: STRING (url)
- latitude: FLOAT64
- longitude: FLOAT64
- ward: STRING (e.g. Ward A, Ward B, Ward C, etc.)
- created_at: TIMESTAMP
- sla_deadline: TIMESTAMP
- resolved_at: TIMESTAMP (NULL if unresolved)
- escalation_level: INT64

Rules:
1. Return ONLY a JSON object containing the SQL query to execute: { "sql": "..." }.
2. Do NOT output markdown code blocks (\`\`\`), backticks, or any other formatting. Output raw JSON.
3. Ensure the SQL uses standard BigQuery syntax (use_legacy_sql = false).
4. Do NOT attempt to delete, modify, or insert data. Write only read-only SELECT queries.
5. If the question cannot be answered using the tickets table schema, return an error message in JSON: { "error": "Reason why..." }.`;

  try {
    console.log(`Translating NL question to SQL: "${question}"`);
    const sqlResponseString = await callGemini(question, systemInstruction, true);
    
    // Support parsing code blocks if Gemini outputs them accidentally
    let cleanJson = sqlResponseString.trim();
    if (cleanJson.startsWith('```json')) {
      cleanJson = cleanJson.substring(7);
    }
    if (cleanJson.endsWith('```')) {
      cleanJson = cleanJson.substring(0, cleanJson.length - 3);
    }
    cleanJson = cleanJson.trim();

    const sqlObj = JSON.parse(cleanJson);
    
    if (sqlObj.error) {
      return res.status(400).json({ error: sqlObj.error });
    }

    const sqlQuery = sqlObj.sql;
    console.log(`Generated SQL:`, sqlQuery);

    // Run query on BigQuery
    const rows = await runBigQuery(sqlQuery);
    console.log(`Query returned ${rows.length} rows.`);

    // Generate natural language interpretation of results using Gemini
    const summaryPrompt = `Based on the admin's question: "${question}"
And the SQL query executed: "${sqlQuery}"
And the raw query results: ${JSON.stringify(rows)}

Provide a concise, direct, human-friendly summary of the results. Address the admin directly. Keep it professional and professional-looking.`;

    const summaryText = await callGemini(summaryPrompt, 'You are an intelligent data assistant summarizing civic issue analytics.');

    res.json({
      sql: sqlQuery,
      data: rows,
      summary: summaryText
    });
  } catch (error) {
    console.error('NL query error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ----------------------------------------------------
// UI STATIC SERVING
// ----------------------------------------------------
// Serve static files from the React frontend app
app.use(express.static(path.join(__dirname, 'dist')));

// Catch-all route to serve index.html for React Router
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Start the server
app.listen(PORT, () => {
  console.log(`ReportIt backend service running on http://localhost:${PORT}`);
});
