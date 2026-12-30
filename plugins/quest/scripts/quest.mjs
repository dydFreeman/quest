#!/usr/bin/env node
// quest: measures the stories and backlog of a Godot game and says when the scope is too large. It warns, it never blocks.
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { compareStory, isQuestFolder, readRules, readText, showRules, storyRules } from './rules.mjs'

export const DEFAULTS = {
  systems: 2, scenes: 3, scripts: 5, lines: 250, // per story
  growth: 1.5, // actual lines / estimated lines
  storiesPerFeature: 7, doing: 1, features: 2, // backlog
}
const ESTIMATE_FORMAT = 'Estimate: systems=weapons, HUD; scenes=2; scripts=3; lines=150; multiplayer=no'
const MB = 1024 * 1024
// Settings of this computer. They live outside every repository, so they are never versioned.
const USER_CONFIG = join(homedir(), '.quest.json')
const NOT_CONFIGURED = 'not configured, run the setup skill'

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
// It had stories and all of them are closed. Whether the Feature is finished is up to the user.
export const noStoriesLeft = i => i.feature && i.stories?.total > 0 && i.stories.completed === i.stories.total
export function judgeBacklog(issues, limits) {
  const active = activeBacklog(issues)
  const features = active.filter(i => i.feature && !noStoriesLeft(i))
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
        nodes { number title issueType { name } parent { number } subIssuesSummary { total completed } labels(first: 50) { nodes { name } } }
      } } }`
  const pages = JSON.parse(gh('api', 'graphql', '--paginate', '--slurp', '-F', 'owner={owner}', '-F', 'name={repo}', '-f', `query=${query}`))
  return pages.flatMap(p => p.data.repository.issues.nodes).map(n => {
    const labels = n.labels.nodes.map(l => l.name)
    return { number: n.number, title: n.title, labels, parent: n.parent?.number ?? null, stories: n.subIssuesSummary, feature: n.issueType?.name === 'Feature' || labels.includes('feature') }
  })
}
function readUs(root, number) {
  if (!/^\d+$/.test(number ?? '')) throw new Error(`invalid story number: ${number}`)
  const local = localBacklog(root)
  if (local) {
    const found = local.issues.find(i => i.number === Number(number))
    if (!found) throw new Error(`#${number} is not in backlog/`)
    return found
  }
  return JSON.parse(gh('issue', 'view', number, '--json', 'title,body'))
}

// Same objects as readIssues, closed ones included; null when the game uses GitHub.
export function localBacklog(root) {
  if (!isQuestFolder(root, 'backlog')) return null
  const branches = (tryGit(root, 'for-each-ref', '--format=%(refname:short)', 'refs/heads/us/') ?? '').split('\n')
  const started = new Set(branches.map(b => Number(/^us\/(\d+)-/.exec(b)?.[1])))
  const problems = []
  const issues = []
  for (const name of readdirSync(join(root, 'backlog'))) {
    const number = Number(/^(\d+)\b.*\.md$/i.exec(name)?.[1] ?? NaN)
    if (Number.isNaN(number)) continue
    const problem = text => problems.push(`backlog/${name}: ${text}`)
    const text = readText(join(root, 'backlog', name))
    const [, header, body] = /^---\n([^]*?)\n---(?:\n([^]*))?$/.exec(text) ?? []
    if (header === undefined) { problem('no header between two --- lines'); continue }
    const fields = Object.fromEntries(header.split('\n').filter(l => l.trim()).map(l => {
      const [key, ...value] = l.split(':')
      return [key.trim(), value.join(':').trim()]
    }))
    for (const key of Object.keys(fields)) if (!['type', 'feature', 'status'].includes(key)) problem(`unknown field "${key}"`)
    const { type, status, feature: parent } = fields
    if (!['feature', 'story'].includes(type)) problem('type must be feature or story')
    if (!['open', 'later', 'done'].includes(status)) problem('status must be open, later or done')
    if (parent !== undefined && (type !== 'story' || !/^\d+$/.test(parent))) problem('feature must be a number, and only in a story')
    const title = /^# +(.+)$/m.exec(body ?? '')?.[1].trim()
    if (!title) problem('no "# " title')
    if (issues.some(i => i.number === number)) problem(`number ${number} is already used`)
    const labels = status === 'later' ? ['later'] : type === 'story' && status === 'open' && started.has(number) ? ['doing'] : []
    issues.push({ name, number, title, body: body ?? '', feature: type === 'feature', parent: parent ? Number(parent) : null, status, labels })
  }
  for (const i of issues) {
    if (i.parent !== null && !issues.some(f => f.feature && f.number === i.parent)) problems.push(`backlog/${i.name}: #${i.parent} is not a Feature`)
    const stories = issues.filter(s => s.parent === i.number)
    i.stories = { total: stories.length, completed: stories.filter(s => s.status === 'done').length }
  }
  if (problems.length) throw new Error(`the backlog has files to correct:\n  ${problems.join('\n  ')}`)
  issues.sort((a, b) => a.number - b.number)
  return { issues, next: Math.max(0, ...issues.map(i => i.number)) + 1 }
}

// Every story, closed ones included, for the rules. Issues closed as not planned changed nothing in the game.
function readStories(root) {
  const local = localBacklog(root)
  if (local) return local.issues.filter(i => !i.feature).map(i => ({ ...i, closed: i.status === 'done', later: i.status === 'later' }))
  // ponytail: one call with at most 1000 issues, paginate if a game ever has more.
  const issues = JSON.parse(gh('issue', 'list', '--state', 'all', '--limit', '1000', '--json', 'number,title,body,state,stateReason,labels'))
  return issues.filter(i => i.stateReason !== 'NOT_PLANNED').map(i => ({ ...i, closed: i.state === 'CLOSED', later: i.labels.some(l => l.name === 'later') }))
}

const IGNORED_ERRORS = /still in use at exit|in use exist at exit/ // shutdown noise, not an error of the game
export function godotErrors(output) {
  return output.split(/\r?\n/).filter(l => /ERROR:|Parse Error/.test(l) && !IGNORED_ERRORS.test(l)).map(l => l.trim())
}

export function readUserConfig(file = USER_CONFIG) {
  if (!existsSync(file)) return {}
  let config
  try { config = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) } catch (e) { throw new Error(`${file} is not valid JSON: ${e.message}`) }
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error(`${file} must contain an object`)
  if (config.godot !== undefined && typeof config.godot !== 'string') throw new Error(`${file}: "godot" must be the path of the executable`)
  return config
}

export function findGodot(file = USER_CONFIG) {
  return readUserConfig(file).godot ?? null
}

const isFile = path => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false

// "4.7.1.stable.mono.official.abc" -> { version: '4.7', mono: true }; null when the program is not Godot.
export function godotVersion(exe, spawn = spawnSync) {
  const r = spawn(exe, ['--version'], { encoding: 'utf8', timeout: 20_000 })
  const found = /^(\d+\.\d+)\.\S*/m.exec(r.error ? '' : r.stdout ?? '')
  return found && { version: found[1], mono: /\.mono\b/.test(found[0]) }
}

export function projectInfo(root) {
  const file = join(root, 'project.godot')
  const features = existsSync(file) ? /^config\/features=(.*)$/m.exec(readFileSync(file, 'utf8'))?.[1] ?? '' : ''
  return { version: /"(\d+\.\d+)"/.exec(features)?.[1] ?? null, csharp: features.includes('"C#"') }
}

export function compareVersions(godot, project) {
  if (project.version && godot.version !== project.version) return `Godot is ${godot.version} but the project uses ${project.version}`
  if (project.csharp && !godot.mono) return 'the project uses C# but this Godot is not the .NET build'
  return null
}

// On Windows only the console build surely prints what the check reads.
function preferConsole(exe) {
  const consoleBuild = exe.replace(/(?<!_console)\.exe$/i, '_console.exe')
  return isFile(consoleBuild) ? consoleBuild : exe
}

export function configureGodot(path, file = USER_CONFIG, spawn = spawnSync) {
  let exe = resolve(path)
  if (!isFile(exe)) throw new Error(`not a file: ${exe}`)
  exe = preferConsole(exe)
  const found = godotVersion(exe, spawn)
  if (!found) throw new Error(`this program does not answer like Godot: ${exe}`)
  if (!found.version.startsWith('4.')) throw new Error(`Godot 4 is required, this is ${found.version}: ${exe}`)
  writeFileSync(file, `${JSON.stringify({ ...readUserConfig(file), godot: exe }, null, 2)}\n`)
  return { exe, ...found }
}

function searchRoots() {
  const home = homedir()
  const env = name => process.env[name]
  const roots = process.platform === 'win32'
    ? ['C:\\Godot', 'C:\\Tools', env('ProgramFiles') && join(env('ProgramFiles'), 'Godot'), env('LOCALAPPDATA') && join(env('LOCALAPPDATA'), 'Programs'),
        env('LOCALAPPDATA') && join(env('LOCALAPPDATA'), 'Microsoft', 'WinGet', 'Packages'), join(home, 'scoop', 'apps', 'godot'),
        env('ProgramFiles(x86)') && join(env('ProgramFiles(x86)'), 'Steam', 'steamapps', 'common', 'Godot Engine')]
    : ['/Applications', join(home, 'Applications'), join(home, '.local', 'bin'), '/opt']
  return [...roots, ...['Downloads', 'Desktop', 'Documents', 'Godot'].map(d => join(home, d))].filter(Boolean)
}

export function searchGodot(roots, pathDirs = []) {
  const found = new Set()
  const windows = process.platform === 'win32'
  const matches = name => windows ? /^godot.*\.exe$/i.test(name) : /^godot[^/]*$/i.test(name) && !/\.(zip|app|tscn|gd|md|txt|desktop)$/i.test(name)
  const visit = (dir, depth) => {
    let entries
    try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
    const names = new Set(entries.filter(e => !e.isDirectory()).map(e => e.name.toLowerCase()))
    for (const e of entries) {
      const path = join(dir, e.name)
      if (e.isDirectory()) {
        if (depth > 0 && !/^(node_modules|\..*)$/.test(e.name)) visit(path, depth - 1)
      } else if (matches(e.name) && (/_console\.exe$/i.test(e.name) || !names.has(e.name.toLowerCase().replace(/\.exe$/, '_console.exe')))) found.add(path)
    }
  }
  for (const dir of pathDirs) visit(dir, 0)
  for (const dir of roots) visit(dir, 3)
  return [...found]
}

// Windows remembers the programs that were started: it finds a Godot extracted in any folder.
export function commandPaths(output) {
  return [...new Set([...output.matchAll(/^\s+(\S.*?godot[^\\]*\.exe)\.(?:FriendlyAppName|ApplicationCompany)\s/gim)].map(m => m[1]))]
}
function startedBefore() {
  if (process.platform !== 'win32') return []
  const key = 'HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\Shell\\MuiCache'
  return commandPaths(spawnSync('reg', ['query', key], { encoding: 'utf8', maxBuffer: 64 * MB }).stdout ?? '')
    .filter(isFile).map(preferConsole)
}

// quest.json is a personal setting too: exclude it in this clone only, without changing .gitignore.
export function ignoreLocally(root) {
  const exclude = tryGit(root, 'rev-parse', '--git-path', 'info/exclude')
  if (!exclude) return null
  if (tryGit(root, 'ls-files', '--', 'quest.json')) return 'tracked'
  if (tryGit(root, 'check-ignore', 'quest.json')) return 'ignored'
  const file = resolve(root, exclude)
  mkdirSync(dirname(file), { recursive: true })
  const text = existsSync(file) ? readFileSync(file, 'utf8') : ''
  appendFileSync(file, `${text && !text.endsWith('\n') ? '\n' : ''}quest.json\n`)
  return 'ignored'
}

function setup(root, path) {
  const project = projectInfo(root)
  const report = (exe, found) => {
    const problem = compareVersions(found, project)
    console.log(`  ${exe}\n    Godot ${found.version}${found.mono ? ' .NET' : ''}${problem ? ` - WARNING: ${problem}` : ''}`)
  }
  if (path !== undefined) {
    const { exe, ...found } = configureGodot(path)
    console.log(`Saved in ${USER_CONFIG}:`)
    report(exe, found)
  } else {
    const exe = findGodot()
    console.log(exe ? `Configured: ${exe}` : 'Godot is not configured yet.')
    console.log(`Project: ${project.version ? `Godot ${project.version}` : 'version unknown'}${project.csharp ? ', C#' : ''}`)
    const files = [...startedBefore(), ...searchGodot(searchRoots(), (process.env.PATH ?? '').split(delimiter).filter(Boolean))]
    const all = [...new Set(files)].map(e => [e, godotVersion(e)]).filter(([, v]) => v)
    console.log(all.length ? 'Found on this computer:' : 'No Godot found in the usual folders.')
    for (const [e, v] of all) report(e, v)
  }
  const state = ignoreLocally(root)
  if (state === 'ignored') console.log('quest.json is kept out of version control in this clone.')
  if (state === 'tracked') console.log('WARNING: quest.json is already versioned: git rm --cached quest.json stops tracking it.')
  return 0
}

// Godot can exit with 0 even after a SCRIPT ERROR, so the output decides.
export function runGodot(dir, exe, spawn = spawnSync) {
  const skipped = why => ({ code: 2, text: `Godot check: NOT RUN (${why})` })
  const failed = errors => ({ code: 1, text: ['Godot check: FAILED', ...errors.map(e => `  ${e}`)].join('\n') })
  if (!exe) return skipped(`Godot ${NOT_CONFIGURED}`)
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
  const local = isQuestFolder(root, 'backlog')
  const auth = local ? null : spawnSync('gh', ['auth', 'status'], { encoding: 'utf8' })
  const exe = findGodot()
  const godot = exe && isFile(exe) ? godotVersion(exe) : null
  const mismatch = godot && compareVersions(godot, projectInfo(root))
  const items = [
    ['git repository', !!tryGit(root, 'rev-parse', '--git-dir'), 'git init'],
    ...(local ? [] : [
      ['gh installed', !auth.error, 'get it from https://cli.github.com, then open a new terminal; or run the setup skill to keep the backlog in local files'],
      ['gh signed in to GitHub', !auth.error && auth.status === 0, 'gh auth login'],
    ]),
    ['Godot', !!godot, exe ? `${exe} does not start, run the setup skill` : NOT_CONFIGURED],
    ['project.godot', existsSync(join(root, 'project.godot')), 'open the folder of the Godot project'],
  ]
  for (const [name, ok, fix] of items) console.log(ok ? `ok      ${name}` : `MISSING ${name}: ${fix}`)
  if (mismatch) console.log(`WARNING ${mismatch}`)
  console.log(`backlog: ${local ? 'local files, in backlog/' : 'GitHub'}`)
  console.log(`rules: ${isQuestFolder(root, 'rules') ? 'in rules/' : 'none'}`)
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
  setup [--godot <path>]         find Godot, or save its path in ~/.quest.json
  estimate "<line>" | --us <n>   judge an estimate (${ESTIMATE_FORMAT})
  diff [--us <n>] [--base <ref>] measure the work in progress
  backlog                        open Features and stories
  rules [--us <n>]               the rules of the game, or those a story changes
  godot                          import and start the project without a window`

function main([command, ...args]) {
  const options = {}
  const words = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--us' || args[i] === '--base' || args[i] === '--godot') {
      options[args[i].slice(2)] = args[i + 1]
      if (args[++i] === undefined) throw new Error(`${args[i - 1]} needs a value`)
    } else words.push(args[i])
  }
  const root = projectDir(process.cwd())

  switch (command) {
    case 'check': return check(root)
    case 'setup': return setup(root, options.godot)
    case 'estimate': {
      const us = options.us === undefined ? null : readUs(root, options.us)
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
          estimate = parseEstimate(readUs(root, options.us).body)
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
      const local = localBacklog(root)
      const issues = local ? local.issues.filter(i => i.status !== 'done') : readIssues()
      const show = (i, pad = '') => console.log(`${pad}#${i.number} ${i.title}${i.labels.length ? ` [${i.labels.join(', ')}]` : ''}`)
      const shown = new Set(issues.filter(i => i.feature).map(i => i.number))
      for (const f of issues.filter(i => i.feature)) {
        show(f)
        if (noStoriesLeft(f)) console.log('  no open stories left: ask the user whether to close it, keep it open or add stories')
        for (const u of issues.filter(i => i.parent === f.number && !i.feature)) { show(u, '  '); shown.add(u.number) }
      }
      const loose = issues.filter(i => !shown.has(i.number))
      if (loose.length) { console.log('Without an open Feature:'); loose.forEach(i => show(i, '  ')) }
      if (!issues.length) console.log('No open issues.')
      if (local) console.log(`Next number: ${local.next}`)
      verdict(judgeBacklog(issues, limits), 'TOO MUCH IN PROGRESS')
      return 0
    }
    case 'rules': {
      const found = readRules(root)
      if (!found) throw new Error('this game has no rules yet: run the rules skill to start them')
      if (options.us !== undefined) {
        const us = readUs(root, options.us)
        const states = compareStory({ number: Number(options.us), body: us.body }, found.rules)
        console.log(`Story #${options.us}: ${us.title}`)
        for (const s of states) console.log(`  ${s.state}: ${s.action} ${s.system} / ${s.name}${s.why ? ` (${s.why})` : ''}`)
        if (!states.length) console.log('  It changes no rules.')
        verdict([...storyRules(us.body).problems, ...states.filter(s => s.state === 'conflict').map(s => `${s.system} / ${s.name}: ${s.why}`)], 'TO REVIEW')
        return 0
      }
      let stories = null
      try { stories = readStories(root) } catch (e) { console.log(`Stories: not read (${e.message})`) }
      verdict(showRules(found, stories), 'TO REVIEW')
      return 0
    }
    case 'godot': {
      if (!existsSync(join(root, 'project.godot'))) throw new Error('project.godot not found: run this from the folder of the Godot project')
      const exe = findGodot()
      const found = exe && isFile(exe) ? godotVersion(exe) : null
      // Importing with another version would convert the files of the project.
      const mismatch = found && compareVersions(found, projectInfo(root))
      if (mismatch) throw new Error(`Godot check: NOT RUN (${mismatch})`)
      const r = runGodot(root, exe)
      console.log(r.text)
      return r.code
    }
    default: throw new Error(USAGE)
  }
}

if (process.argv[1]?.endsWith('quest.mjs')) {
  try { process.exitCode = main(process.argv.slice(2)) } catch (e) { console.error(e.message); process.exitCode = 2 }
}
