// One-time setup on a new laptop:  bun run setup
//
// 1. Creates the Python virtual environment in .venv (if missing)
// 2. Installs the Python packages from requirements.txt into it
// 3. Installs the web packages (web/node_modules)
// 4. Checks that both datasets are in place
//
// Needs: Bun, and Python 3.10 or newer on PATH (python on Windows, python3 elsewhere).
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = import.meta.dir
const windows = process.platform === 'win32'
const venvPython = windows ? join(root, '.venv', 'Scripts', 'python.exe') : join(root, '.venv', 'bin', 'python')

function run(title: string, cmd: string[], cwd = root) {
  console.log(`\n> ${title}\n  ${cmd.join(' ')}`)
  const result = Bun.spawnSync({ cmd, cwd, stdout: 'inherit', stderr: 'inherit' })
  if (result.exitCode !== 0) {
    console.error(`\nSetup stopped: "${title}" failed (exit code ${result.exitCode}).`)
    process.exit(result.exitCode ?? 1)
  }
}

function findPython(): string | null {
  const candidates = windows ? ['python', 'py'] : ['python3', 'python']
  for (const name of candidates) {
    const result = Bun.spawnSync({ cmd: [name, '--version'], stdout: 'pipe', stderr: 'pipe' })
    const version = `${result.stdout}${result.stderr}`.trim()
    if (result.exitCode === 0 && /Python 3\.(1\d|[2-9]\d)/.test(version)) return name
  }
  return null
}

// 1. Python environment
if (!existsSync(venvPython)) {
  const python = findPython()
  if (!python) {
    console.error(
      'Python 3.10 or newer was not found.\n' +
        'Install it from https://www.python.org/downloads/ (tick "Add python.exe to PATH"), open a new terminal, and run bun run setup again.',
    )
    process.exit(1)
  }
  run('Creating the Python environment (.venv)', [python, '-m', 'venv', '.venv'])
} else {
  console.log('\n> Python environment (.venv) already exists')
}

// 2. Python packages
run('Upgrading pip', [venvPython, '-m', 'pip', 'install', '--upgrade', 'pip', '--quiet'])
run('Installing Python packages (OpenCV, scikit-learn, FastAPI...)', [
  venvPython, '-m', 'pip', 'install', '-r', 'requirements.txt',
])

// 3. Web packages
run('Installing web packages', [process.execPath, 'install'], join(root, 'web'))

// 4. Datasets (included in the repository; checked in case a copy is incomplete)
const missing = ['dataset1', 'dataset2'].filter((name) => {
  const folder = join(root, 'datasets', name)
  return !existsSync(folder) || !readdirSync(folder, { withFileTypes: true }).some((entry) => entry.isDirectory())
})

console.log('\n----------------------------------------------')
if (missing.length) {
  console.log(`Setup finished, but these datasets are missing: ${missing.join(', ')}`)
  console.log('Copy the dataset folders you received into datasets/ so that it looks like:')
  console.log('  datasets/dataset1/yaleB01/...')
  console.log('  datasets/dataset2/pins_Adriana Lima/...')
  console.log('The platform still starts; a missing set shows as an error in the sidebar.')
} else {
  console.log('Setup finished. Both datasets are in place.')
}
console.log('\nStart the platform with:  bun run dev')
console.log('Then open http://localhost:5173')
