
export interface SoundscapeAnalysis {
  mood: string;
  suggestedSounds: string[];
  narrativeScript: string;
  themeColor: string;
}

export enum AppState {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  GENERATING_AUDIO = 'GENERATING_AUDIO',
  PLAYING = 'PLAYING',
  ERROR = 'ERROR'
}
