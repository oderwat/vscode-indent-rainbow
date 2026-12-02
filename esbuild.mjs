// node esbuild.mjs [--production] [--watch]
import * as esbuild from 'esbuild';

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

/** @type {import('esbuild').BuildOptions} */
const common = {
  entryPoints: ['src/extension.ts'],
  bundle: true,
  format: 'cjs',
  // VS Code 1.52
  target: 'es2019',
  external: ['vscode'],
  minify: production,
  sourcemap: !production,
  sourcesContent: false,
  logLevel: 'info',
};

const targets = [
  { ...common, platform: 'node', outfile: 'dist/extension.js' },
  { ...common, platform: 'browser', outfile: 'dist/web/extension.js' },
];

if (watch) {
  for (const options of targets) {
    const ctx = await esbuild.context(options);
    await ctx.watch();
  }
} else {
  await Promise.all(targets.map((options) => esbuild.build(options)));
}
