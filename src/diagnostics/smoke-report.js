const fs = require('node:fs');
const path = require('node:path');

function writeSmokeReport(outputPath, report) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(report, null, 2), 'utf8');
}

module.exports = { writeSmokeReport };
