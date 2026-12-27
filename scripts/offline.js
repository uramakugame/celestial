// Export the browser build as a single playable HTML file, in script order.
const fs = require('node:fs');
const path = require('node:path');
const { version } = require('../package.json');
const read = (file) => fs.readFileSync(path.resolve(__dirname, '..', 'public', file), 'utf8');
const publicDir = path.resolve(__dirname, '..', 'public');
const audio = fs.readdirSync(publicDir).filter(file => file.endsWith('.mp3')).map(file => {
  const name = path.basename(file, '.mp3');
  const encoded = fs.readFileSync(path.join(publicDir, file), 'base64');
  return '<script type="audio/mpeg" id="embedded-' + name + '">' + encoded + '</script>';
}).join('\n');
const bundle = read('index.html')
  .replace('<script src="sound.js">', audio + '\n    <script src="sound.js">')
  .replace(
    /<link rel="stylesheet" href="([\w.-]+)"\s*\/?>/g,
    (_, file) => '<style>\n' + read(file) + '\n</style>',
  )
  .replace(
    /<script src="([\w.-]+)"><\/script>/g,
    (_, file) => '<script>\n' + read(file) + '\n</script>',
  );
if (/<link rel="stylesheet"|<script src=/.test(bundle))
  throw Error('Offline version has external assets');
const target = path.resolve(__dirname, '..', 'dist');
fs.mkdirSync(target, { recursive: true });
const file = path.join(target, 'Celestial-v' + version + '.html');
fs.writeFileSync(file, bundle);
console.log('Created', file);
