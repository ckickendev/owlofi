export const strings = {
  appName: 'Owlofi',
  tagline: 'Night music that drifts into rain.',
  notifications: {
    explanation:
      'Allow notifications so Owlofi can keep playing with your screen off and show Play/Pause controls.',
    continueButton: 'Continue',
    notNow: 'Not now',
  },
  home: {
    welcome: 'Pick a window. Stay as long as you like.',
    settings: 'Settings',
    comingSoon: 'Music on its way',
    nowPlaying: 'Playing now',
    playHint: 'Starts playing',
    openHint: 'Opens the player',
  },
  player: {
    back: 'All windows',
    play: 'Play',
    pause: 'Pause',
    stop: 'Stop',
    goToSleep: "I'm going to bed",
    backToMusic: 'Back to music',
    driftFor: 'Drift to sleep over',
    minutes: (n: number) => `${n} min`,
    sound: 'Sound and timer',
    done: 'Done',
    modes: { chill: 'Chill', sleep: 'Sleep' },
    status: {
      idle: 'Ready when you are',
      starting: 'Opening the window…',
      paused: 'Paused',
      chill: 'Up late',
      thinning: 'The music is thinning out',
      warmth: 'The warmth is taking over',
      warmthFading: 'The warmth is fading too',
      outside: (what: string) => `Only the ${what} now`,
      interrupted:
        'Another app is using the sound. Tap Play when you want it back.',
      error:
        "The sound couldn't start. Close other apps that play sound, then tap Play.",
      musicMissing: "The music couldn't load. The rest is still playing.",
    },
    retryMusic: 'Try the music again',
    levels: {
      music: 'Music',
      warmth: 'Warmth',
      warmthHint: 'Comes in while you drift off',
      outside: 'Outside',
    },
    timer: 'Turn off after',
    timerOff: 'Never',
    timerHours: (n: number) => (n === 1 ? '1 hour' : `${n} hours`),
    timerEnds: (time: string) => `Fades out at ${time}`,
    dimHint: 'Touch to brighten',
  },
  settings: {
    title: 'Settings',
    back: 'Back',
    allNight: {
      title: 'Keep it playing all night',
      intro:
        'Some phones close apps to save battery. If the sound stops at night, change this once:',
      brands: [
        {
          name: 'Pixel and most phones',
          steps: 'Settings > Apps > Owlofi > App battery usage > Unrestricted',
        },
        {
          name: 'Samsung',
          steps:
            'Settings > Apps > Owlofi > Battery > Unrestricted. Then Battery > Background usage limits > Never auto sleeping apps > add Owlofi',
        },
        {
          name: 'Xiaomi, Redmi, Poco',
          steps:
            'Settings > Apps > Manage apps > Owlofi > Battery saver > No restrictions. Then lock Owlofi in Recents',
        },
        {
          name: 'Oppo, Realme, OnePlus',
          steps:
            'Settings > Apps > Owlofi > Battery usage > allow background activity',
        },
      ],
      note: 'Menu names can differ a little between phones.',
      open: "Open Owlofi's phone settings",
    },
    listening: {
      title: 'Listening safely',
      body: 'Keep the volume low, just loud enough to hear in a quiet room. Before the first night, check that you can still hear your alarm over the sound.',
    },
    privacy: {
      title: 'Privacy',
      body: 'Your levels, last window and playback log stay on this phone. Owlofi has no account and no tracking, and never uses the microphone.',
    },
    licences: { title: 'Sound credits', licence: 'License' },
    version: 'Version',
    debug: 'Debug player',
  },
  debugPlayer: {
    sceneLabel: 'Scene',
    stateLabel: 'Status',
    trackLabel: 'Now playing',
    noTrack: 'None',
    switchesLabel: 'Track switches',
    modeLabel: 'Mode',
    modes: { chill: 'Chill', sleep: 'Sleep' },
    goToSleep: "I'm going to bed",
    backToMusic: 'Back to music',
    driftLabel: 'Drift',
    driftPreview: 'Fast preview (30 min in 60 s)',
    sleepTimerLabel: 'Sleep timer',
    sleepTimerOff: 'Off',
    endsAtLabel: 'Ends at',
    play: 'Play',
    pause: 'Pause',
    resume: 'Resume',
    stop: 'Stop',
    nextTrack: 'Next track',
    recentSessionsTitle: 'Recent overnight logs',
    noSessions: 'No recorded sessions yet.',
    layers: {
      music: 'Music',
      pad: 'Pad',
      ambience: 'Rain ambience',
    },
  },
} as const;
