// Random pair/group assignment algorithms for live sessions.
// Pure functions — no I/O — so the distribution rules can be reasoned about
// (and tested) independently of the database/realtime plumbing.

function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j]!, arr[i]!]
  }
  return arr
}

// Pair Work: groups of 2. If the participant count is odd, the last group
// becomes a group of 3 instead of leaving one participant alone. A single
// participant (no possible pairing) is the only case left in their own group.
//
//   2 -> [2]        3 -> [3]        4 -> [2,2]
//   5 -> [2,3]       7 -> [2,2,3]
export function assignPairs<T>(participants: T[]): T[][] {
  const shuffled = shuffle(participants)
  const n = shuffled.length
  if (n === 0) return []
  if (n <= 3) return [shuffled]

  const remainder = n % 2
  const pairCount = remainder === 0 ? n / 2 : (n - 3) / 2

  const groups: T[][] = []
  let i = 0
  for (let p = 0; p < pairCount; p++) {
    groups.push(shuffled.slice(i, i + 2))
    i += 2
  }
  if (remainder === 1) {
    groups.push(shuffled.slice(i, i + 3))
  }
  return groups
}

// Group Work: distribute participants into groups as close to
// `targetSize` as possible, balanced so sizes differ by at most one,
// avoiding a group of 1 whenever there are 2+ participants.
export function assignGroups<T>(participants: T[], targetSize: number): T[][] {
  const shuffled = shuffle(participants)
  const n = shuffled.length
  if (n === 0) return []
  if (n <= 3) return [shuffled]

  const size = Math.max(2, targetSize)
  let groupCount = Math.max(1, Math.round(n / size))
  while (groupCount > 1 && Math.floor(n / groupCount) < 2) groupCount--

  const base = Math.floor(n / groupCount)
  const remainder = n % groupCount

  const groups: T[][] = []
  let i = 0
  for (let g = 0; g < groupCount; g++) {
    const thisSize = base + (g < remainder ? 1 : 0)
    groups.push(shuffled.slice(i, i + thisSize))
    i += thisSize
  }
  return groups
}
