// Starts the whole platform on localhost with one command:  bun run dev
//
//   http://localhost:5173  web platform (Vite, run by Bun)
//   http://localhost:8000  recognition API (Python: the models in src/)
//
// `bun run dev.ts --api-only` starts just the API.
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const root = import.meta.dir
const apiOnly = process.argv.includes('--api-only')

// Prefer the project's virtual environment, then whatever Python is on PATH.
const pythonCandidates = [
  join(root, '.venv', 'Scripts', 'python.exe'),
  join(root, '.venv', 'bin', 'python'),
]
const python = pythonCandidates.find((path) => existsSync(path)) ?? (process.platform === 'win32' ? 'python' : 'python3')

// If the platform is already running (for example in another terminal), say so
// plainly instead of letting Vite and uvicorn fail with port errors.
async function isUp(url: string) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(1500) })
    return true
  } catch {
    return false
  }
}
const [apiUp, webUp] = await Promise.all([
  isUp('http://127.0.0.1:8000/api/health'),
  apiOnly ? Promise.resolve(false) : isUp('http://localhost:5173/'),
])
if (apiUp || webUp) {
  console.log('\nThe platform is already running. Open http://localhost:5173')
  console.log('To restart it, stop the other copy first (Ctrl+C in its terminal), then run: bun run dev\n')
  process.exit(0)
}

const children: Bun.Subprocess[] = []

function start(name: string, cmd: string[], cwd: string) {
  console.log(`[${name}] ${cmd.join(' ')}`)
  const child = Bun.spawn({ cmd, cwd, stdout: 'inherit', stderr: 'inherit', stdin: 'inherit' })
  children.push(child)
  child.exited.then((code) => {
    console.log(`[${name}] exited with code ${code}`)
    shutdown(code ?? 0)
  })
}

let stopping = false
function shutdown(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill()
  process.exit(code)
}
process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

start('api', [python, '-m', 'uvicorn', 'server.app:app', '--host', '127.0.0.1', '--port', '8000'], root)
if (!apiOnly) {
  // process.execPath is the running bun binary, so this works even when bun is not on PATH
  start('web', [process.execPath, 'run', 'dev'], join(root, 'web'))
  console.log('Open http://localhost:5173  (the first start trains the models; the large set takes a few minutes)')
}
