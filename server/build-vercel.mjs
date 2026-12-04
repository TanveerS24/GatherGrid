import { build } from 'esbuild';

/**
 * Bundle src/vercel.ts into dist/vercel.js for Node.js serverless execution.
 * Inlines workspace packages (@gathergrid/shared) so Node.js does not attempt
 * to load raw TypeScript files from node_modules/@gathergrid/shared/src/index.ts,
 * while keeping third-party npm dependencies external.
 */
await build({
  entryPoints: ['src/vercel.ts'],
  outfile: 'dist/vercel.js',
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  sourcemap: true,
  plugins: [
    {
      name: 'externalize-third-party-deps',
      setup(pluginBuild) {
        pluginBuild.onResolve({ filter: /^[^./]/ }, (args) => {
          if (args.path === '@gathergrid/shared' || args.path.startsWith('@gathergrid/shared/')) {
            return undefined; // bundle @gathergrid/shared
          }
          return { path: args.path, external: true };
        });
      },
    },
  ],
});
