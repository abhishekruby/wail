export interface Settings {
  sound: boolean;
  calm: boolean;
  language: 'en' | 'hi';
}

export function loadSettings(
  get: (k: string) => string | null,
  prefersReducedMotion: boolean
): Settings {
  const lang = get('hush.language');
  return {
    sound: get('hush.sound') !== 'off',
    calm: get('hush.calm') === 'on' || prefersReducedMotion,
    language: lang === 'hi' ? 'hi' : 'en'
  };
}

export function isCalm(settings: Settings): boolean {
  return settings.calm;
}
