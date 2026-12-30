import type { Team } from '../domain/watch';

const roster: [string, string, string][] = [
  ['ATL', 'Atlanta Hawks', '#C7313D'],
  ['BOS', 'Boston Celtics', '#08774C'],
  ['BKN', 'Brooklyn Nets', '#323840'],
  ['CHA', 'Charlotte Hornets', '#12687A'],
  ['CHI', 'Chicago Bulls', '#BF153D'],
  ['CLE', 'Cleveland Cavaliers', '#841D43'],
  ['DAL', 'Dallas Mavericks', '#1261A1'],
  ['DEN', 'Denver Nuggets', '#264879'],
  ['DET', 'Detroit Pistons', '#BB2440'],
  ['GSW', 'Golden State Warriors', '#2158B0'],
  ['HOU', 'Houston Rockets', '#B41A40'],
  ['IND', 'Indiana Pacers', '#234E79'],
  ['LAC', 'LA Clippers', '#284672'],
  ['LAL', 'Los Angeles Lakers', '#643F92'],
  ['MEM', 'Memphis Grizzlies', '#496593'],
  ['MIA', 'Miami Heat', '#9D123C'],
  ['MIL', 'Milwaukee Bucks', '#136343'],
  ['MIN', 'Minnesota Timberwolves', '#1E4C71'],
  ['NOP', 'New Orleans Pelicans', '#244168'],
  ['NYK', 'New York Knicks', '#1556A9'],
  ['OKC', 'Oklahoma City Thunder', '#076FA4'],
  ['ORL', 'Orlando Magic', '#176899'],
  ['PHI', 'Philadelphia 76ers', '#1E56A6'],
  ['PHX', 'Phoenix Suns', '#934326'],
  ['POR', 'Portland Trail Blazers', '#BE333B'],
  ['SAC', 'Sacramento Kings', '#603F8C'],
  ['SAS', 'San Antonio Spurs', '#47505D'],
  ['TOR', 'Toronto Raptors', '#B92142'],
  ['UTA', 'Utah Jazz', '#493A88'],
  ['WAS', 'Washington Wizards', '#274565'],
];

export const teams: Team[] = roster.map(([abbreviation, name, color]) => ({
  id: abbreviation,
  league: 'NBA',
  abbreviation,
  name,
  color,
}));

const teamIds = new Set(teams.map((team) => team.id));

export function isTeamId(value: unknown): value is string {
  return typeof value === 'string' && teamIds.has(value);
}
