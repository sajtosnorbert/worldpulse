const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

async function main() {
  // 1. Verify Node 25 built-in node:sqlite
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT)');
  db.prepare('INSERT INTO t (name) VALUES (?)').run('node:sqlite works');
  const rows = db.prepare('SELECT * FROM t').all();
  console.log('SQLITE_CHECK:', JSON.stringify(rows));

  // 2. Fetch live USGS Earthquake GeoJSON sample
  const url = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';
  const res = await fetch(url);
  console.log('USGS_STATUS:', res.status);
  if (!res.ok) {
    throw new Error(`USGS returned ${res.status}`);
  }
  const data = await res.json();
  console.log('USGS_COUNT:', data.features?.length ?? 0);
  const sample = {
    fetchedAt: new Date().toISOString(),
    sourceUrl: url,
    metadata: data.metadata,
    sampleFeatures: (data.features || []).slice(0, 3),
  };
  const outPath = path.join(__dirname, 'usgs-sample.json');
  fs.writeFileSync(outPath, JSON.stringify(sample, null, 2), 'utf8');
  console.log('SAVED_SAMPLE:', outPath);
}

main().catch((err) => {
  console.error('CHECK_ERROR:', err);
  process.exit(1);
});
