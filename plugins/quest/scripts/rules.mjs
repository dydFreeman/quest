// The rules of the game: what it does today, in rules/<system>.md, kept true by the stories that change it.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const readText = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replaceAll('\r\n', '\n')

// The title of its README tells a folder of quest apart from one with the same name that the game already had.
export function isQuestFolder(root, folder) {
  const readme = join(root, folder, 'README.md')
  return existsSync(readme) && new RegExp(`^# quest ${folder}\\s*$`, 'm').test(readText(readme))
}

const slug = text => text.trim().toLowerCase().replace(/\s+/g, '-')
const sameRule = (a, b) => a.system === b.system && slug(a.name) === slug(b.name)
const label = r => `${r.system} / ${r.name}`

// null when the game keeps no rules.
export function readRules(root) {
  if (!isQuestFolder(root, 'rules')) return null
  const rules = []
  const problems = []
  for (const file of readdirSync(join(root, 'rules')).filter(f => /\.md$/i.test(f) && !/^readme\.md$/i.test(f)).sort()) {
    const system = file.slice(0, -3)
    const problem = text => problems.push(`rules/${file}: ${text}`)
    let title = null
    let rule = null
    let fenced = false
    const own = []
    for (const line of readText(join(root, 'rules', file)).split('\n')) {
      if (/^\s*```/.test(line)) fenced = !fenced
      const heading = !fenced && /^(#{1,2}) +(.+?)\s*$/.exec(line)
      const field = !fenced && /^- (Check|Story): *(.*?)\s*$/i.exec(line)
      if (heading && heading[1] === '#') title ??= heading[2]
      else if (heading) own.push(rule = { system, name: heading[2], text: '', checks: [], stories: [] })
      else if (!rule) continue
      else if (field && /check/i.test(field[1])) rule.checks.push(field[2])
      else if (field) {
        const numbers = field[2].split(',').map(n => n.trim().replace(/^#/, ''))
        if (numbers.every(n => /^\d+$/.test(n))) rule.stories.push(...numbers.map(Number))
        else problem(`"${rule.name}": "- Story:" needs numbers separated by commas`)
      } else rule.text += `${line}\n`
    }
    if (!title) problem('no "# " title')
    else if (slug(title) !== system) problem(`the title should be the name of the system, as in the file name: ${system}`)
    own.forEach((r, i) => {
      if (own.findIndex(o => sameRule(o, r)) < i) problem(`"${r.name}" is written twice`)
      if (!r.text.trim()) problem(`"${r.name}" has no description`)
      if (!r.checks.length) problem(`"${r.name}" has no "- Check:"`)
      for (const check of r.checks) {
        const path = /^test +(?:res:\/\/)?(.+)$/i.exec(check)?.[1]
        if (/^none$/i.test(check)) problem(`"${r.name}" is not verified yet`)
        else if (path ? !existsSync(join(root, path)) : !/^playtest$/i.test(check)) problem(path ? `"${r.name}": ${path} does not exist` : `"${r.name}": unknown check "${check}" (test <file>, playtest or none)`)
      }
    })
    rules.push(...own)
  }
  return { rules, problems }
}

// The "## Rules" section of a story: what it adds, changes or removes.
export function storyRules(body) {
  const changes = []
  const problems = []
  let inside = false
  for (const line of (body ?? '').split(/\r?\n/)) {
    if (/^#{1,2} /.test(line)) { inside = /^## +Rules\s*$/i.test(line); continue }
    if (!inside || !/^[-*] /.test(line)) continue
    const [, action, system, name, text = ''] = /^[-*] +\**(Added|Changed|Removed)\**:\** *([^/]+?) *\/ *([^:]+?) *(?:: *(.*?))?\s*$/i.exec(line) ?? []
    if (!action || (!text && !/removed/i.test(action))) problems.push(`rule not understood: "${line.trim()}"`)
    else changes.push({ action: action[0].toUpperCase() + action.slice(1).toLowerCase(), system: slug(system), name, text })
  }
  return { changes, problems }
}

export function compareStory(story, rules) {
  return storyRules(story.body).changes.map(change => {
    const rule = rules.find(r => sameRule(r, change))
    const mine = rule?.stories.includes(story.number)
    if (change.action === 'Removed') return { ...change, state: rule ? 'to apply' : 'applied' }
    if (mine) return { ...change, state: 'applied' }
    if (change.action === 'Added') return { ...change, state: rule ? 'conflict' : 'to apply', why: rule && 'the rule already exists' }
    return { ...change, state: rule ? 'to apply' : 'conflict', why: rule ? undefined : 'the rule does not exist' }
  })
}

// Stories do not record when they were closed: between two that touch the same rule, the higher number counts as later.
export function forgotten(stories, rules) {
  const closed = stories.filter(s => s.closed).flatMap(s => storyRules(s.body).changes.map(c => ({ ...c, number: s.number })))
  const out = []
  for (const c of closed) {
    const rule = rules.find(r => sameRule(r, c))
    const others = closed.filter(o => o.number !== c.number && sameRule(o, c))
    if (c.action === 'Removed') {
      if (rule && !others.some(o => o.action === 'Added' && o.number > c.number)) out.push(`#${c.number} is closed, but "${label(c)}" is still in rules/`)
    } else if (!rule) {
      if (!others.some(o => o.action === 'Removed')) out.push(`#${c.number} is closed, but "${label(c)}" is not in rules/`)
    } else if (!rule.stories.includes(c.number) && !others.some(o => o.action === 'Removed' && o.number > c.number)) {
      out.push(`#${c.number} is closed, but "${label(c)}" does not name it in "- Story:"`)
    }
  }
  return out
}

// Prints the whole picture and returns what to review. stories is null when the backlog could not be read.
export function showRules({ rules, problems }, stories) {
  for (const system of new Set(rules.map(r => r.system))) {
    console.log(system)
    for (const r of rules.filter(r => r.system === system)) console.log(`  ${r.name}: ${r.checks.join(', ') || 'no check'}`)
  }
  const open = (stories ?? []).filter(s => !s.closed)
  const planned = open.flatMap(s => storyRules(s.body).changes.map(c => `  #${s.number} ${c.action} ${label(c)}${s.later ? ' [later]' : ''}`))
  if (planned.length) console.log(`Planned:\n${planned.join('\n')}`)
  const tested = rules.filter(r => r.checks.some(c => /^test /i.test(c))).length
  const played = rules.filter(r => r.checks.some(c => /^playtest$/i.test(c)) && !r.checks.some(c => /^test /i.test(c))).length
  console.log(`${rules.length} rules: ${tested} with tests, ${played} by playtest only, ${rules.length - tested - played} not verified`)
  return [...problems, ...open.flatMap(s => storyRules(s.body).problems.map(p => `#${s.number}: ${p}`)), ...forgotten(stories ?? [], rules)]
}
