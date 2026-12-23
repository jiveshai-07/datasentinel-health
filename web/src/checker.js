// The same rules as the Python pipeline, running inside the browser
export const RULES = {
  Age: [1, 13], Sex: [0, 1], BMI: [10, 100],
  HighBP: [0, 1], HighChol: [0, 1], Diabetes_binary: [0, 1],
}
const PRIVATE = ['name', 'phone', 'email', 'address']

export function checkRows(rows, columns) {
  const missingColumns = Object.keys(RULES).filter((c) => !columns.includes(c))
  const hidden = columns.filter((c) => PRIVATE.includes(c.toLowerCase()))
  const shown = columns.filter((c) => !hidden.includes(c))
  const seen = new Set()
  const clean = [], bad = []
  let duplicates = 0

  for (const row of rows) {
    const key = JSON.stringify(columns.map((c) => row[c]))
    if (seen.has(key)) { duplicates++; continue }
    seen.add(key)
    const problems = []
    for (const [column, [low, high]] of Object.entries(RULES)) {
      if (!columns.includes(column)) continue
      const value = String(row[column] ?? '').trim()
      if (value === '') problems.push(`missing ${column}`)
      else if (!(Number(value) >= low && Number(value) <= high)) problems.push(`invalid ${column}: ${value}`)
    }
    const safe = Object.fromEntries(shown.map((c) => [c, row[c]]))
    if (problems.length) bad.push({ ...safe, problem: problems.join(', ') })
    else clean.push(safe)
  }
  const score = missingColumns.length || !rows.length ? 0 : (100 * clean.length) / rows.length
  return { total: rows.length, duplicates, clean, bad, hidden, missingColumns, score }
}
