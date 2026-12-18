export const MIN_TEAMS = 2;
export const MAX_TEAMS = 16;
export const DEFAULT_TEAMS = 7;

export function randomizeTeams(maxN = MAX_TEAMS) {
  const cap = Math.max(MIN_TEAMS, Math.min(MAX_TEAMS, Number(maxN) || MAX_TEAMS));
  return Math.floor(Math.random() * (cap - MIN_TEAMS + 1)) + MIN_TEAMS;
}

export function buildTournamentSteps(n) {
  let teams = n;
  let totalMatches = 0;
  let round = 0;

  const steps = [
    {
      kind: "intro",
      round: 0,
      teams,
      matches: 0,
      bye: false,
      advance: teams,
      totalMatches: 0,
    },
  ];

  while (teams > 1) {
    round += 1;
    const isOdd = teams % 2 === 1;
    const matches = Math.floor(teams / 2);
    const advance = matches + (isOdd ? 1 : 0);
    totalMatches += matches;
    steps.push({
      kind: "round",
      round,
      teams,
      matches,
      bye: isOdd,
      advance,
      totalMatches,
    });
    teams = advance;
  }

  steps.push({
    kind: "done",
    round,
    teams: 1,
    matches: 0,
    bye: false,
    advance: 1,
    totalMatches,
  });

  return steps;
}
