export type SiriIntent =
  | { type: 'play-discovery' }
  | { type: 'play-favorites'; shuffle?: boolean }
  | { type: 'play-downloaded'; shuffle?: boolean }
  | { type: 'play-recent' }
  | { type: 'play-radio'; tag?: string }
  | { type: 'play-query'; query: string }
  | { type: 'open-search'; query?: string }
  | { type: 'open-lyrics' }
  | { type: 'open-queue' }
  | { type: 'open-library' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'toggle-shuffle' }
  | { type: 'like-current' }
  | { type: 'download-current' };

export interface SiriShortcutRecipe {
  id: string;
  title: string;
  spokenPhrase: string;
  description: string;
  path: string;
  intent: SiriIntent;
  isTemplate?: boolean;
}

export const SIRI_SHORTCUT_RECIPES: SiriShortcutRecipe[] = [
  {
    id: 'voice-command',
    title: 'Ask Sonora (Voice Command)',
    spokenPhrase: 'Hey Siri, Sonora Command',
    description: 'Pair with Dictate Text in Shortcuts to speak any song, artist, genre, or playback command.',
    path: '/?siri=',
    intent: { type: 'play-discovery' },
    isTemplate: true,
  },
  {
    id: 'discovery',
    title: 'Discovery Station',
    spokenPhrase: 'Hey Siri, Play my Sonora Discovery',
    description: 'Starts personalized tracks tuned to your taste profile.',
    path: '/?action=play-discovery',
    intent: { type: 'play-discovery' },
  },
  {
    id: 'favorites',
    title: 'Shuffle Favorites',
    spokenPhrase: 'Hey Siri, Shuffle Sonora Favorites',
    description: 'Shuffles and plays your starred songs right away.',
    path: '/?action=play-favorites&shuffle=1',
    intent: { type: 'play-favorites', shuffle: true },
  },
  {
    id: 'downloads',
    title: 'Offline Downloads',
    spokenPhrase: 'Hey Siri, Play Sonora Downloads',
    description: 'Plays music stored offline on this device.',
    path: '/?action=play-downloaded',
    intent: { type: 'play-downloaded' },
  },
  {
    id: 'radio',
    title: 'Live Radio',
    spokenPhrase: 'Hey Siri, Open Sonora Radio',
    description: 'Switches to Live Radio and tunes in to a featured broadcast.',
    path: '/?action=play-radio',
    intent: { type: 'play-radio' },
  },
  {
    id: 'lyrics',
    title: 'Synced Lyrics',
    spokenPhrase: 'Hey Siri, Show Sonora Lyrics',
    description: 'Opens Now Playing directly to word-by-word synced lyrics.',
    path: '/?action=open-lyrics',
    intent: { type: 'open-lyrics' },
  },
];

/**
 * Deterministic natural-language command parser for Siri Shortcuts / Dictate Text.
 * Strips filler words like "on Sonora" or "please" before matching intents.
 */
export function parseSiriCommand(raw: string): SiriIntent | null {
  const cleaned = raw
    .trim()
    .replace(/[“”"'?!.]+/g, '')
    .replace(/\b(?:hey\s+siri|ok\s+siri|please|can\s+you|could\s+you|would\s+you)\b/gi, '')
    .replace(/\b(?:on|in|with|using)\s+(?:sonora(?:\s+music)?|apple\s+music)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  // Playback controls
  if (/^(pause|stop|hold on|pause music|stop music|pause playback)$/.test(lower)) {
    return { type: 'pause' };
  }
  if (/^(resume|continue|unpause|resume music|keep playing)$/.test(lower)) {
    return { type: 'resume' };
  }
  if (/^(next|skip|next song|next track|skip song|skip track)$/.test(lower)) {
    return { type: 'next' };
  }
  if (/^(prev|previous|back|previous song|previous track|go back)$/.test(lower)) {
    return { type: 'prev' };
  }
  if (/(like|favorite|star|love|save)\s+(this|the\s+current)\s+(song|track)/.test(lower) || lower === 'like this' || lower === 'favorite this') {
    return { type: 'like-current' };
  }
  if (/(download|save\s+offline)\s+(this|the\s+current)\s+(song|track)/.test(lower) || lower === 'download this') {
    return { type: 'download-current' };
  }

  // Screens / panels
  if (/\b(lyrics?|sing)\b/.test(lower) && /^(show|open|view|see|what are|display|launch)/.test(lower)) {
    return { type: 'open-lyrics' };
  }
  if (lower === 'lyrics' || lower === 'open lyrics') {
    return { type: 'open-lyrics' };
  }
  if (/\b(queue|up next|playing next)\b/.test(lower)) {
    return { type: 'open-queue' };
  }
  if (/^(open|show|go to)\s+(my\s+)?library$/.test(lower)) {
    return { type: 'open-library' };
  }

  // Discovery / Recommendations
  if (
    /\b(discovery(\s+station)?|made for you|something i like|recommend(?:ations|ed)?|my vibe|my mix|personalized|auto\s*dj)\b/.test(
      lower
    )
  ) {
    return { type: 'play-discovery' };
  }

  // Favorites / Liked
  if (/\b(favorites?|favourites?|liked(\s+songs|\s+tracks)?|starred)\b/.test(lower)) {
    return { type: 'play-favorites', shuffle: /\bshuffle\b/.test(lower) };
  }

  // Offline Downloads
  if (/\b(downloads?|downloaded|offline(\s+music|\s+songs|\s+tracks)?)\b/.test(lower)) {
    return { type: 'play-downloaded', shuffle: /\bshuffle\b/.test(lower) };
  }

  // Recently played
  if (/\b(recently\s+played|recent\s+songs?|history|last\s+played)\b/.test(lower)) {
    return { type: 'play-recent' };
  }

  // Live Radio
  const radioMatch = lower.match(/^(?:play|open|start|tune(?:\s+in)?(?:\s+to)?)\s+([a-z0-9 -]*?)\s*radio$/);
  if (radioMatch) {
    const tag = radioMatch[1]?.replace(/\b(live|the|some|my|on)\b/g, '').trim();
    return { type: 'play-radio', tag: tag || undefined };
  }
  if (/^(radio|live radio|open radio|play radio)$/.test(lower)) {
    return { type: 'play-radio' };
  }

  // Shuffle toggle
  if (/^shuffle(\s+music|\s+on|\s+queue)?$/.test(lower)) {
    return { type: 'toggle-shuffle' };
  }

  // Explicit search
  const searchMatch = cleaned.match(/^(?:search(?:\s+for)?|find|look\s+up)\s+(.+)$/i);
  if (searchMatch?.[1]) {
    return { type: 'open-search', query: searchMatch[1].trim() };
  }

  // Play <song / artist / genre>
  const playMatch = cleaned.match(/^(?:play|put\s+on|listen\s+to|start)\s+(.+)$/i);
  if (playMatch?.[1]) {
    const query = playMatch[1]
      .replace(/^(?:some|a\s+song\s+called|the\s+song|track|music\s+by)\s+/i, '')
      .trim();
    if (query) {
      return { type: 'play-query', query };
    }
  }

  if (lower === 'play') {
    return { type: 'resume' };
  }

  // Fallback: treat freeform dictated text (e.g. "SZA Snooze") as a playable query
  return { type: 'play-query', query: cleaned };
}

/**
 * Parses URL query parameters produced by iOS Shortcuts, PWA quick actions, or Siri links.
 */
export function parseSiriUrlParams(search: string): SiriIntent | null {
  const params = new URLSearchParams(search);
  const siriText = params.get('siri');
  if (siriText && siriText.trim()) {
    return parseSiriCommand(siriText);
  }

  const action = (params.get('action') || '').trim().toLowerCase();
  const q = (params.get('q') || '').trim().slice(0, 120);
  const shouldShuffle = params.get('shuffle') === '1' || params.get('shuffle') === 'true';

  switch (action) {
    case 'play-discovery':
    case 'discovery':
      return { type: 'play-discovery' };
    case 'play-favorites':
    case 'favorites':
      return { type: 'play-favorites', shuffle: shouldShuffle };
    case 'play-downloaded':
    case 'downloads':
      return { type: 'play-downloaded', shuffle: shouldShuffle };
    case 'play-recent':
    case 'recent':
      return { type: 'play-recent' };
    case 'play-radio':
    case 'radio':
      return { type: 'play-radio', tag: q || undefined };
    case 'play':
      return q ? { type: 'play-query', query: q } : { type: 'resume' };
    case 'open-search':
    case 'search':
      return { type: 'open-search', query: q || undefined };
    case 'open-lyrics':
    case 'lyrics':
      return { type: 'open-lyrics' };
    case 'open-queue':
    case 'queue':
      return { type: 'open-queue' };
    case 'open-library':
    case 'library':
      return { type: 'open-library' };
    case 'pause':
      return { type: 'pause' };
    case 'resume':
      return { type: 'resume' };
    case 'next':
      return { type: 'next' };
    case 'prev':
      return { type: 'prev' };
    case 'shuffle':
      return { type: 'toggle-shuffle' };
    case 'like':
      return { type: 'like-current' };
    case 'download':
      return { type: 'download-current' };
    default:
      return null;
  }
}

export function describeSiriIntent(intent: SiriIntent): string {
  switch (intent.type) {
    case 'play-discovery':
      return 'Starting Discovery Station';
    case 'play-favorites':
      return intent.shuffle ? 'Shuffling your Favorites' : 'Playing your Favorites';
    case 'play-downloaded':
      return 'Playing Offline Downloads';
    case 'play-recent':
      return 'Resuming Recently Played';
    case 'play-radio':
      return intent.tag ? `Tuning in to ${intent.tag} radio` : 'Opening Live Radio';
    case 'play-query':
      return `Playing “${intent.query}”`;
    case 'open-search':
      return intent.query ? `Searching “${intent.query}”` : 'Opening Search';
    case 'open-lyrics':
      return 'Opening Synced Lyrics';
    case 'open-queue':
      return 'Opening Playing Next';
    case 'open-library':
      return 'Opening Library';
    case 'pause':
      return 'Paused';
    case 'resume':
      return 'Resumed playback';
    case 'next':
      return 'Skipped to next song';
    case 'prev':
      return 'Previous song';
    case 'toggle-shuffle':
      return 'Toggled shuffle';
    case 'like-current':
      return 'Updated Favorites';
    case 'download-current':
      return 'Saving song offline';
  }
}
