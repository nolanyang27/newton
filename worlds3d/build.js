/* Bundles worlds3d/src into app/world3d.js: one classic script, so it also runs from file://.
   In this folder: npm install, then npm run build. */
const path = require('path');
require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, 'src/index.js')], outfile: process.argv[2] || path.join(__dirname, '../app/world3d.js'),
  bundle: true, minify: true, format: 'iife', target: 'es2020', legalComments: 'none',
  banner: { js: '/* Newton worlds. Includes three.js r188, MIT License, copyright three.js authors. Source: worlds3d */' },
});
