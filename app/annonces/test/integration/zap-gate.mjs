// Porte de qualité du DAST : lit le rapport JSON d'OWASP ZAP et échoue s'il y a une alerte HAUTE
// (seuil fixé par la politique de sécurité P4, § 5). Les autres alertes sont affichées, non bloquantes.
//   node zap-gate.mjs reports/zap-report.json

import { readFileSync } from 'node:fs';

const RISK = { 0: 'Info', 1: 'Faible', 2: 'Moyenne', 3: 'Haute' };
const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const alerts = (report.site ?? []).flatMap((site) => site.alerts ?? []);

const counts = { 0: 0, 1: 0, 2: 0, 3: 0 };
for (const alert of alerts) {
  const risk = Number(alert.riskcode);
  counts[risk] += 1;
  console.log(`[${RISK[risk]}] ${alert.name} (règle ${alert.pluginid}, ${alert.count ?? alert.instances?.length ?? 1} occurrence(s))`);
}
console.log(`\nDAST ZAP : ${counts[3]} haute(s), ${counts[2]} moyenne(s), ${counts[1]} faible(s), ${counts[0]} info.`);

if (counts[3] > 0) {
  console.error('Échec : au moins une alerte de risque HAUT (politique de sécurité § 5).');
  process.exit(1);
}
