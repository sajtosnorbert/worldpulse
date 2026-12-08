const BASE = 'http://localhost:3000/api';

async function api(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text };
}

async function run() {
  const accounts = await api('/auth/demo-accounts');
  console.log('1. Demo accounts:', accounts.status, accounts.json?.map((a) => `${a.email}(${a.role})`));

  const alex = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'alex@worldpulse.dev', password: 'demo1234' }) });
  const maya = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'maya@worldpulse.dev', password: 'demo1234' }) });
  const admin = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@worldpulse.dev', password: 'admin1234' }) });
  console.log('2. Logins:', { alex: alex.status, maya: maya.status, admin: admin.status });

  const alexRules = await api('/rules', { headers: { Authorization: `Bearer ${alex.json.token}` } });
  const mayaRules = await api('/rules', { headers: { Authorization: `Bearer ${maya.json.token}` } });
  console.log('3. Isolated rules:', {
    alex: alexRules.json?.map((r) => r.name),
    maya: mayaRules.json?.map((r) => `${r.name}${r.regionFilter ? ' [' + r.regionFilter + ']' : ''}`),
  });

  const alexChannels = await api('/channels', { headers: { Authorization: `Bearer ${alex.json.token}` } });
  const mayaChannels = await api('/channels', { headers: { Authorization: `Bearer ${maya.json.token}` } });
  console.log('4. Isolated channels + health:', {
    alex: alexChannels.json?.map((c) => `${c.label} (rules=${c.health?.activeRuleCount}, sent=${c.health?.sentCount}, failed=${c.health?.failedCount})`),
    maya: mayaChannels.json?.map((c) => `${c.label} (rules=${c.health?.activeRuleCount}, sent=${c.health?.sentCount})`),
  });

  const alexAdminBlock = await api('/admin/overview', { headers: { Authorization: `Bearer ${alex.json.token}` } });
  console.log('5. Non-admin /admin/overview status (expect 403):', alexAdminBlock.status);

  const adminOverview = await api('/admin/overview', { headers: { Authorization: `Bearer ${admin.json.token}` } });
  console.log('6. Admin overview:', adminOverview.status, 'sources:', adminOverview.json?.autoPoll?.sources?.map((s) => s.key));

  const pollBbc = await api('/admin/sources/bbc_world_news/poll', { method: 'POST', headers: { Authorization: `Bearer ${admin.json.token}` } });
  console.log('7. Live BBC RSS poll:', pollBbc.status, pollBbc.json?.run ? `fetched=${pollBbc.json.run.fetchedCount}, inserted=${pollBbc.json.run.insertedCount}, alerts=${pollBbc.json.deliveriesTriggered}` : pollBbc.text);

  const pollMarkets = await api('/admin/sources/coingecko_markets/poll', { method: 'POST', headers: { Authorization: `Bearer ${admin.json.token}` } });
  console.log('8. Live Markets poll:', pollMarkets.status, pollMarkets.json?.run ? `fetched=${pollMarkets.json.run.fetchedCount}, inserted=${pollMarkets.json.run.insertedCount}, alerts=${pollMarkets.json.deliveriesTriggered}` : pollMarkets.text);

  const adminRules = await api('/admin/rules', { headers: { Authorization: `Bearer ${admin.json.token}` } });
  console.log('9. Admin all-users rules:', adminRules.status, adminRules.json?.map((r) => `${r.userName}: ${r.name}`));

  // Logout cleanup
  await api('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${alex.json.token}` } });
  await api('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${maya.json.token}` } });
  await api('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${admin.json.token}` } });
  console.log('10. All test sessions logged out cleanly.');
}

run().catch((e) => { console.error(e); process.exit(1); });
