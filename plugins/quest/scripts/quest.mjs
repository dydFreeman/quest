#!/usr/bin/env node
// quest: measures the stories and backlog of a Godot game and says when the scope is too large. It warns, it never blocks.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { delimiter, dirname, join } from 'node:path'

export const DEFAULTS = {
  systems: 2, scenes: 3, scripts: 5, lines: 250, // per story
  growth: 1.5, // actual lines / estimated lines
  storiesPerFeature: 7, doing: 1, features: 2, // backlog
}
const ESTIMATE_FORMAT = 'Estimate: systems=weapons, HUD; scenes=2; scripts=3; lines=150; multiplayer=no'
const MB = 1024 * 1024

export function loadConfig(dir) {
  const file = join(dir, 'quest.json')
  if (!existsSync(file)) return { ...DEFAULTS }
  let user
  try { user = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) } catch (e) { throw new Error(`quest.json is not valid JSON: ${e.message}`) }
  if (!user || typeof user !== 'object' || Array.isArray(user)) throw new Error('quest.json must contain an object')
  for (const [key, value] of Object.entries(user)) {
    if (!Object.hasOwn(DEFAULTS, key)) throw new Error(`quest.json: unknown key "${key}" (allowed: ${Object.keys(DEFAULTS).join(', ')})`)
    if (typeof value !== 'number' || !(value > 0)) throw new Error(`quest.json: "${key}" must be a positive number`)
  }
  return { ...DEFAULTS, ...user }
}

export function parseEstimate(text) {
  const found = (text ?? '').matchAll(/^[\s>*_`-]*(?:\d+[.)]\s*)?[*_`]*Estimate[*_`]*:[\s*_`]*(.+)$/gim)
  for (const [, line] of found) {
    const estimate = parseLine(line)
    if (estimate) return estimate
  }
  return null
}
function parseLine(line) {
  const f = Object.fromEntries(line.replace(/[\s*_`.]+$/, '').split(';').map(p => p.split('=').map(s => s.trim())).map(([k, v]) => [k.toLowerCase(), v ?? '']))
  const systems = (f.systems ?? '').split(',').map(s => s.trim()).filter(Boolean)
  const numbers = [f.scenes, f.scripts, f.lines]
  if (!systems.length || !numbers.every(n => /^\d+$/.test(n ?? '')) || !/^(yes|no)$/i.test(f.multiplayer ?? '')) return null
  const [scenes, scripts, lines] = numbers.map(Number)
  return { systems, scenes, scripts, lines, multiplayer: !/^no$/i.test(f.multiplayer) }
}

export function judge({ systems, scenes, scripts, lines }, limits, estimate) {
  const out = []
  if (systems && systems.length > limits.systems) out.push(`systems: ${systems.length} (max ${limits.systems}): ${systems.join(', ')}`)
  if (scenes > limits.scenes) out.push(`scenes: ${scenes} (max ${limits.scenes})`)
  if (scripts > limits.scripts) out.push(`scripts: ${scripts} (max ${limits.scripts})`)
  if (lines > limits.lines) out.push(`lines of code: ${lines} (max ${limits.lines})`)
  if (estimate && lines > estimate.lines * limits.growth) out.push(`grown beyond the estimate: ${lines} lines against ${estimate.lines} estimated (max ${limits.growth} times)`)
  return out
}

function git(dir, ...args) {
  return execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * MB })
}
function tryGit(dir, ...args) {
  try { return git(dir, ...args).trim() } catch { return null }
}

// The Godot project folder; without project.godot, the root of the git repository.
function projectDir(from) {
  for (let dir = from; ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'project.godot')) || existsSync(join(dir, '.git'))) return dir
    if (dirname(dir) === dir) return from
  }
}

const currentBranch = dir => tryGit(dir, 'symbolic-ref', '--short', '-q', 'HEAD')

// The candidate closest to HEAD wins, so commits of main that are not pushed yet do not count in the story.
// When working directly on main the comparison is with origin, otherwise commits already made would count as zero.
export function findBase(dir) {
  const current = currentBranch(dir)
  const remote = tryGit(dir, 'rev-parse', '--abbrev-ref', 'origin/HEAD')
  let best = null
  for (const ref of new Set(['main', 'master', 'origin/main', 'origin/master', remote].filter(Boolean))) {
    const mergeBase = ref !== current && tryGit(dir, 'merge-base', ref, 'HEAD')
    if (!mergeBase) continue
    const distance = Number(tryGit(dir, 'rev-list', '--count', `${mergeBase}..HEAD`))
    if (!best || distance < best.distance) best = { ref, distance }
  }
  if (!best && ['main', 'master'].includes(current)) return current
  if (!best) throw new Error('no base branch found (main or master): pass it with --base <ref>')
  return best.ref
}

const counted = path => !/(^|\/)(addons|\.godot)\//.test(path)
const isScene = path => path.endsWith('.tscn')
const isScript = path => /\.(gd|cs)$/.test(path)

export function measureDiff(dir, base) {
  const root = projectDir(dir)
  if (!tryGit(root, 'rev-parse', '--show-toplevel')) throw new Error('this folder is not a git repository (or git is not installed)')
  if (!tryGit(root, 'rev-parse', '--verify', '-q', 'HEAD')) throw new Error('the git repository has no commits yet')
  base ??= findBase(root)
  const mergeBase = tryGit(root, 'merge-base', '--end-of-options', base, 'HEAD')
  if (!mergeBase) throw new Error(`base branch not found: ${base}`)

  const files = [] // { path, added }
  // With -z a rename is "added\tdeleted\t" NUL old NUL new NUL.
  const parts = git(root, 'diff', '--numstat', '-z', '-M', '--no-ext-diff', '--diff-filter=d', mergeBase, '--', '.').split('\0')
  for (let i = 0; i < parts.length - 1; i++) {
    const [added, , ...path] = parts[i].split('\t')
    const name = path.join('\t')
    files.push({ path: name || parts[i += 2], added: Number(added) || 0 })
  }
  for (const path of git(root, 'ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean)) {
    if (!isScript(path)) { files.push({ path, added: 0 }); continue }
    const text = readFileSync(join(root, path), 'utf8')
    files.push({ path, added: text.split('\n').length - (text === '' || text.endsWith('\n') ? 1 : 0) })
  }
  const mine = files.filter(f => counted(f.path))
  const scripts = mine.filter(f => isScript(f.path))
  return { base, scenes: mine.filter(f => isScene(f.path)).length, scripts: scripts.length, lines: scripts.reduce((n, f) => n + f.added, 0) }
}

const parked = i => i.labels.includes('later')
function activeBacklog(issues) {
  const later = new Set(issues.filter(parked).map(i => i.number))
  return issues.filter(i => !later.has(i.number) && !later.has(i.parent))
}
export function judgeBacklog(issues, limits) {
  const active = activeBacklog(issues)
  const features = active.filter(i => i.feature)
  const doing = active.filter(i => !i.feature && i.labels.includes('doing'))
  const out = []
  if (features.length > limits.features) out.push(`open Features: ${features.length} (max ${limits.features})`)
  if (doing.length > limits.doing) out.push(`stories in progress together: ${doing.length} (max ${limits.doing}): ${doing.map(i => `#${i.number}`).join(', ')}`)
  for (const f of features) {
    const count = active.filter(i => i.parent === f.number).length
    if (count > limits.storiesPerFeature) out.push(`Feature #${f.number}: ${count} open stories (max ${limits.storiesPerFeature})`)
  }
  return out
}

function gh(...args) {
  try {
    return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * MB })
  } catch (e) {
    if (e.code === 'ENOENT') throw new Error('gh is not installed: get it from https://cli.github.com, then run gh auth login')
    throw new Error(`gh: ${(e.stderr || e.message).trim()}`)
  }
}
function readIssues() {
  const query = `query($owner: String!, $name: String!, $endCursor: String) {
    repository(owner: $owner, name: $name) {
      issues(states: OPEN, first: 100, after: $endCursor, orderBy: {field: CREATED_AT, direction: ASC}) {
        pageInfo { hasNextPage endCursor }
        nodes { number title issueType { name } parent { number } labels(first: 50) { nodes { name } } }
      } } }`
  const pages = JSON.parse(gh('api', 'graphql', '--paginate', '--slurp', '-F', 'owner={owner}', '-F', 'name={repo}', '-f', `query=${query}`))
  return pages.flatMap(p => p.data.repository.issues.nodes).map(n => {
    const labels = n.labels.nodes.map(l => l.name)
    return { number: n.number, title: n.title, labels, parent: n.parent?.number ?? null, feature: n.issueType?.name === 'Feature' || labels.includes('feature') }
  })
}
function readUs(number) {
  if (!/^\d+$/.test(number ?? '')) throw new Error(`invalid story number: ${number}`)
  return JSON.parse(gh('issue', 'view', number, '--json', 'title,body'))
}

const IGNORED_ERRORS = /still in use at exit|in use exist at exit/ // shutdown noise, not an error of the game
export function godotErrors(output) {
  return output.split(/\r?\n/).filter(l => /ERROR:|Parse Error/.test(l) && !IGNORED_ERRORS.test(l)).map(l => l.trim())
}

function findGodot() {
  if (process.env.GODOT) return process.env.GODOT
  const names = process.platform === 'win32' ? ['godot_console.exe', 'godot.exe', 'godot4.exe'] : ['godot', 'godot4']
  for (const dir of (process.env.PATH ?? '').split(delimiter).filter(Boolean)) {
    for (const name of names) if (existsSync(join(dir, name))) return join(dir, name)
  }
  return null
}

// Godot can exit with 0 even after a SCRIPT ERROR, so the output decides.
export function runGodot(dir, exe, spawn = spawnSync) {
  const skipped = why => ({ code: 2, text: `Godot check: NOT RUN (${why})` })
  const failed = errors => ({ code: 1, text: ['Godot check: FAILED', ...errors.map(e => `  ${e}`)].join('\n') })
  if (!exe) return skipped('Godot not found: add it to the PATH or set the GODOT variable')
  const start = (program, args) => {
    const r = spawn(program, args, { encoding: 'utf8', timeout: 180_000, maxBuffer: 64 * MB })
    const output = `${r.stdout ?? ''}${r.stderr ?? ''}`
    if (r.error && r.error.code !== 'ETIMEDOUT') return { skipped: skipped(`${program}: ${r.error.code ?? r.error.message}`) }
    if (r.error) return { errors: [`${program} did not finish within 3 minutes`, ...godotErrors(output)] }
    return { output, status: r.status ?? r.signal }
  }
  const step = args => {
    const { output, status, ...stopped } = start(exe, ['--headless', '--path', dir, ...args])
    if (output === undefined) return stopped
    if (!output.trim()) return { skipped: skipped('Godot printed nothing: on Windows use the _console.exe build') }
    const errors = godotErrors(output)
    if (status !== 0) errors.push(`Godot exited with code ${status}`)
    return { errors }
  }
  // Godot does not build C# by itself: without this step the old build would be checked.
  for (const project of readdirSync(dir).filter(f => f.endsWith('.csproj'))) {
    const { output, status, ...stopped } = start('dotnet', ['build', join(dir, project), '--nologo'])
    if (stopped.skipped) return stopped.skipped
    if (stopped.errors) return failed(stopped.errors)
    if (status !== 0) return failed([...new Set(output.split(/\r?\n/).filter(l => /error/i.test(l)).map(l => l.trim())), `dotnet build exited with code ${status}`])
  }
  // The first import of a project can print errors that disappear on the second.
  let result = step(['--import'])
  if (result.errors?.length) result = step(['--import'])
  if (!result.skipped && !result.errors.length) result = step(['--quit-after', '120'])
  if (result.skipped) return result.skipped
  if (result.errors.length) return failed(result.errors)
  return { code: 0, text: 'Godot check: OK (project imported and main scene started without errors)\n  Not checked: scripts and scenes that the main scene does not load in its first moments.' }
}

function check(root) {
  const auth = spawnSync('gh', ['auth', 'status'], { encoding: 'utf8' })
  const exe = findGodot()
  const items = [
    ['git repository', !!tryGit(root, 'rev-parse', '--git-dir'), 'git init'],
    ['gh installed', !auth.error, 'get it from https://cli.github.com, then open a new terminal'],
    ['gh signed in to GitHub', !auth.error && auth.status === 0, 'gh auth login'],
    ['Godot', !!exe && existsSync(exe), 'add it to the PATH or set the GODOT variable to the executable'],
    ['project.godot', existsSync(join(root, 'project.godot')), 'open the folder of the Godot project'],
  ]
  for (const [name, ok, fix] of items) console.log(ok ? `ok      ${name}` : `MISSING ${name}: ${fix}`)
  console.log(`commit email: ${tryGit(root, 'config', 'user.email') ?? 'not set'}`)
  return items.every(([, ok]) => ok) ? 0 : 2
}

function verdict(warnings, bad) {
  console.log(warnings.length ? `VERDICT: ${bad}` : 'VERDICT: OK')
  for (const w of warnings) console.log(`  - ${w}`)
}
function describe(e) {
  return `scenes ${e.scenes}, scripts ${e.scripts}, lines of code ${e.lines}`
}

const USAGE = `usage: quest.mjs <command>
  check                          tools and sign-in
  estimate "<line>" | --us <n>   judge an estimate (${ESTIMATE_FORMAT})
  diff [--us <n>] [--base <ref>] measure the work in progress
  backlog                        open Features and stories on GitHub
  godot                          import and start the project without a window`

function main([command, ...args]) {
  const options = {}
  const words = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--us' || args[i] === '--base') {
      options[args[i].slice(2)] = args[i + 1]
      if (args[++i] === undefined) throw new Error(`${args[i - 1]} needs a value`)
    } else words.push(args[i])
  }
  const root = projectDir(process.cwd())

  switch (command) {
    case 'check': return check(root)
    case 'estimate': {
      const us = options.us === undefined ? null : readUs(options.us)
      const e = parseEstimate(us ? us.body : words.join(' '))
      if (!e) throw new Error(`${us ? `story #${options.us} has no valid estimate` : 'invalid estimate'}. Format: ${ESTIMATE_FORMAT}`)
      if (us) console.log(`Story #${options.us}: ${us.title}`)
      console.log(`Estimated: systems ${e.systems.join(', ')}; ${describe(e)}; multiplayer ${e.multiplayer ? 'yes' : 'no'}`)
      verdict(judge(e, loadConfig(root)), 'TOO LARGE')
      return 0
    }
    case 'diff': {
      if (options.us !== undefined && !/^\d+$/.test(options.us)) throw new Error(`invalid story number: ${options.us}`)
      const limits = loadConfig(root)
      const real = measureDiff(root, options.base)
      let estimate = null
      if (options.us !== undefined) {
        try {
          estimate = parseEstimate(readUs(options.us).body)
          console.log(estimate ? `Estimated: ${describe(estimate)}` : `Estimate: missing or invalid in story #${options.us}, comparison skipped`)
        } catch (e) { console.log(`Estimate: not read (${e.message})`) }
      }
      console.log(`Actual (compared with ${real.base}): ${describe(real)}`)
      if (real.base === currentBranch(root)) console.log(`You are on ${real.base} and there is no origin to compare with: only uncommitted work counts.`)
      verdict(judge(real, limits, estimate), 'TOO LARGE')
      return 0
    }
    case 'backlog': {
      const limits = loadConfig(root)
      const issues = readIssues()
      const show = (i, pad = '') => console.log(`${pad}#${i.number} ${i.title}${i.labels.length ? ` [${i.labels.join(', ')}]` : ''}`)
      const shown = new Set(issues.filter(i => i.feature).map(i => i.number))
      for (const f of issues.filter(i => i.feature)) {
        show(f)
        for (const u of issues.filter(i => i.parent === f.number && !i.feature)) { show(u, '  '); shown.add(u.number) }
      }
      const loose = issues.filter(i => !shown.has(i.number))
      if (loose.length) { console.log('Without an open Feature:'); loose.forEach(i => show(i, '  ')) }
      if (!issues.length) console.log('No open issues.')
      verdict(judgeBacklog(issues, limits), 'TOO MUCH IN PROGRESS')
      return 0
    }
    case 'godot': {
      if (!existsSync(join(root, 'project.godot'))) throw new Error('project.godot not found: run this from the folder of the Godot project')
      const r = runGodot(root, findGodot())
      console.log(r.text)
      return r.code
    }
    default: throw new Error(USAGE)
  }
}

if (process.argv[1]?.endsWith('quest.mjs')) {
  try { process.exitCode = main(process.argv.slice(2)) } catch (e) { console.error(e.message); process.exitCode = 2 }
}
