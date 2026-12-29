// Copies the web app into www/, the folder Capacitor packages into the iOS and Android apps.
// The web version in the project root stays exactly as it is; only www/ gets Capacitor's two
// small browser scripts, which give the app native haptics on iPhone and Android.
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www');
const items = ['index.html', 'css', 'js', 'fonts', 'icons', 'manifest.webmanifest', 'sw.js'];
const vendor = {
  'js/vendor/capacitor.js': 'node_modules/@capacitor/core/dist/capacitor.js',
  'js/vendor/capacitor-haptics.js': 'node_modules/@capacitor/haptics/dist/plugin.js'
};

rmSync(out, { recursive: true, force: true });
for (const item of items) cpSync(join(root, item), join(out, item), { recursive: true });

for (const [to, from] of Object.entries(vendor)) {
  if (!existsSync(join(root, from))) throw new Error(`Missing ${from}. Run "npm install" first.`);
  cpSync(join(root, from), join(out, to));
}

const page = join(out, 'index.html');
const html = readFileSync(page, 'utf8');
const anchor = '<script src="js/vendor/chess.js"></script>';
if (!html.includes(anchor)) throw new Error(`Could not find ${anchor} in index.html.`);
writeFileSync(page, html.replace(anchor,
  '<script src="js/vendor/capacitor.js"></script>\n<script src="js/vendor/capacitor-haptics.js"></script>\n' + anchor));

console.log('Built www/ for Capacitor.');
