/**
 * Central game catalog so the lobby menu and slot manager work uniformly
 * across single-player, AI-filled, and real-time multiplayer games.
 */
const GAMES = {
  kbc: {
    id: 'kbc',
    title: 'KBC Speed Quiz',
    subtitle: 'Fastest Finger First',
    icon: '🏆',
    color: '#ff9f1c',
    description:
      'Bilingual Hindi + English KBC for students: Class 6–10, graduation, and advanced postgraduate question levels.',
    minPlayers: 1,
    maxPlayers: 6,
    supportsSinglePlayer: true,
    supportsBots: true,
    implemented: true,
    defaultSettings: {
      difficulty: 'progressive', // 'progressive' | 'easy' | 'medium' | 'hard'
      category: 'all', // 'all' | 'animals' | 'space' | 'math' | 'gk'
      language: 'both', // 'both' | 'hi' | 'en'
      rounds: 16,
      secondsPerQuestion: 15,
    },
  },
  chor_sipahi: {
    id: 'chor_sipahi',
    title: 'Raja Mantri Chor Sipahi',
    subtitle: '4-Player Chit Classic',
    icon: '👑',
    color: '#9b5de5',
    description:
      'Secret chits are dealt! Raja reveals, and Mantri must catch the Chor before time runs out.',
    minPlayers: 4,
    maxPlayers: 4,
    supportsSinglePlayer: true, // via 3 AI bots filling slots
    supportsBots: true,
    implemented: true,
    branchHint: 'Branch: game/raja-mantri-chor-sipahi',
    defaultSettings: {
      rounds: 5,
      guessSeconds: 20,
    },
  },
  tiktak: {
    id: 'tiktak',
    title: 'Tik Tak Toe',
    subtitle: 'Classic 3×3 Duel',
    icon: '❌',
    color: '#00bbf9',
    description:
      'Real-life 2-player 3×3 Tik Tak Toe! Synced live across devices, Same-Device Pass & Play, or vs AI.',
    minPlayers: 2,
    maxPlayers: 2,
    supportsSinglePlayer: true, // via 1 AI bot or local pass-and-play
    supportsBots: true,
    implemented: true,
    branchHint: 'Branch: game/tic-tac-toe',
    defaultSettings: {
      rounds: 3,
      turnSeconds: 15,
    },
  },
};

function getGameList() {
  return Object.values(GAMES);
}

function getGameMeta(gameId) {
  return GAMES[gameId] || null;
}

module.exports = {
  GAMES,
  getGameList,
  getGameMeta,
};
