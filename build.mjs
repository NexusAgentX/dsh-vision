import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

mkdirSync('lib', { recursive: true })
function run(args) {
  const binary = resolve('node_modules/esbuild/bin/esbuild')
  const result = spawnSync(binary, args, { stdio: 'inherit' })
  if (result.error !== undefined) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
run(['src/remote.ts', '--bundle', '--format=esm', '--platform=node', '--target=node20', '--external:@deepseek-ai/*', '--outfile=lib/remote.js'])
run(['src/temp-images.ts', '--bundle', '--format=esm', '--platform=node', '--target=node20', '--external:@deepseek-ai/*', '--outfile=lib/temp-images.js'])
run(['src/client/paste-reference.ts', '--bundle', '--format=esm', '--platform=node', '--target=node20', '--outfile=lib/paste-reference.js'])
run(['src/client/index.tsx', '--bundle', '--format=cjs', '--platform=browser', '--target=es2020', '--jsx=automatic', '--external:react', '--external:react/jsx-runtime', '--external:@deepseek-ai/dsh-client-runtime/client', '--external:@deepseek-ai/dsh-client-ui-slots', '--banner:js=window.__ModuleLoader__.load({ id: "dsh-vision", factory: (require) => { var module = { exports: {} }; var exports = module.exports;', '--footer:js=return module.exports; } });', '--outfile=lib/client.js'])
