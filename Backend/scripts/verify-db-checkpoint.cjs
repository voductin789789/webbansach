require('dotenv/config');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const checkpoints = ['baseline', 'inventory', 'orders', 'sessions', 'current'];
const target = process.argv[2];
const level = checkpoints.indexOf(target);
if (level < 0) {
  console.error('Choose a schema checkpoint: ' + checkpoints.join(', '));
  process.exit(1);
}

const project = path.resolve(__dirname, '..');
const liveSchema = path.join(project, 'prisma/schema.prisma');
let snapshot = fs.readFileSync(liveSchema, 'utf8').replace(/\r\n/g, '\n');
if (level < 4) snapshot = snapshot.replace(/^  (?:totalPriceExact|priceExact)[^\n]*\n/gm, '');
if (level < 3) snapshot = snapshot
  .replace(/^  (?:lockedAt|sessions)[^\n]*\n/gm, '')
  .replace(/^model AuthSession \{[\s\S]*?^\}\n/m, '');
if (level < 2) snapshot = snapshot
  .replace(/^  (?:requestHash|codCollectedAt|codCollectedById)[^\n]*\n/gm, '')
  .replace(/^  clientRequestId String\?[^\n]*/m, '  clientRequestId String? @unique')
  .replace(/^  @@unique\(\[userId, clientRequestId\]\)\n/m, '');
if (level < 1) snapshot = snapshot.replace(/^  stockVersion[^\n]*\n/m, '');

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bookstore-schema-')), 'checkpoint.prisma');
try {
  fs.writeFileSync(file, snapshot);
  const result = spawnSync(process.execPath, [
    path.join(project, 'node_modules/prisma/build/index.js'), 'migrate', 'diff',
    '--from-schema-datasource', liveSchema, '--to-schema-datamodel', file, '--exit-code',
  ], { cwd: project, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  fs.unlinkSync(file);
  fs.rmdirSync(path.dirname(file));
}
