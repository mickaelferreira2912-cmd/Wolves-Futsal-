
export type Position = 'Goleiro' | 'Fixo' | 'Ala' | 'Pivô';
export type GameType = 'Amistoso' | 'Liga';

export interface Player {
  id: string;
  name: string;
  number: number;
  position: Position;
  age?: number;
  photo?: string; // base64
  createdAt: number;
}

export interface League {
  id: string;
  name: string;
  logo?: string;
}

export interface Goal {
  id: string;
  playerId?: string; // Optional for opponent goals
  assistId?: string;
  time: string; // MM:SS
  half: 1 | 2 | 3; // 1: 1º Tempo, 2: 2º Tempo, 3: Prorrogação
  isOpponent: boolean;
}

export interface Match {
  id: string;
  date: number;
  opponent: string;
  opponentLogo?: string;
  scoreWolves: number;
  scoreOpponent: number;
  penaltiesWolves?: number;
  penaltiesOpponent?: number;
  duration: number; // total minutes
  goals: Goal[];
  completed: boolean;
  gameType: GameType;
  leagueName?: string;
  participatingPlayers: string[]; // IDs of players who played
}

export interface Season {
  id: string;
  name: string;
  startDate: number;
  endDate: number;
  matches: Match[];
  rankingSnapshot: any[]; // Snapshot of the ranking at that time
}

export interface PlayerStats {
  playerId: string;
  goals: number;
  assists: number;
  matches: number;
  averageGoals: number;
  averageAssists: number;
}
