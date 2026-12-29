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
    proNote: 'Pro · 60-second preview',
    previewHint: 'Plays a 60-second preview',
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
      preview: '60-second preview',
      previewEnded: 'That was the preview',
      thinning: 'The music is thinning out',
      warmth: 'The warmth is taking over',
      warmthFading: 'The warmth is fading too',
      outside: (what: string) => `Only the ${what} now`,
      interrupted:
        'Another app is using the sound. Tap Play when you want it back.',
      error:
        "This window couldn't start. Close other apps that play sound and tap Play, or pick another window.",
      musicMissing: "The music couldn't load. The rest is still playing.",
    },
    previewNote: 'This window is part of Owlofi Pro.',
    seePro: 'See Owlofi Pro',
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
      body: 'Your levels, last window and playback log stay on this phone. Owlofi has no account and no tracking, and never uses the microphone. Nothing is sent anywhere.',
      withShop:
        'Your levels, last window and playback log stay on this phone. Owlofi has no account, no ads and no tracking, and never uses the microphone. If you open Owlofi Pro, the app asks Google Play for prices and uses RevenueCat to check what you bought.',
      open: 'Terms and privacy',
    },
    diagnostics: {
      title: 'Something went wrong?',
      body: 'Copy a short report with your app version, phone model, Android version and the last 7 nights of playback. It is only copied. You choose where to paste it.',
      copy: 'Copy diagnostics',
      copied: 'Copied. Paste it into a message when you are ready.',
    },
    licences: { title: 'Sound credits', licence: 'License' },
    version: 'Version',
    debug: 'Debug player',
    preview: 'Scene art preview',
  },
  pro: {
    title: 'Owlofi Pro',
    close: 'Close',
    intro:
      'Pro opens every window, and every new one we add. Rain on the Window stays free all night, with Sleep and Drift.',
    demo: 'Demo store for development. No real money, and not real prices.',
    plans: { yearly: 'Yearly', lifetime: 'Lifetime' },
    price: {
      yearly: (price: string) => `${price} a year`,
      once: (price: string) => `${price}, paid once`,
    },
    charge: {
      trial: (price: string, date: string) =>
        `You pay nothing today. On ${date} you are charged ${price}, then ${price} every year until you cancel. Cancel before ${date} and you pay nothing.`,
      howToCancel:
        'You can cancel any time in the Play Store app: your picture > Payments & subscriptions > Subscriptions.',
      howToCancelIos:
        'You can cancel any time in the Settings app: your name > Subscriptions.',
      yearly: (price: string) =>
        `You are charged ${price} today, then ${price} every year until you cancel.`,
      once: (price: string) =>
        `You are charged ${price} today, once. It never renews.`,
    },
    buy: {
      trial: (days: number) => `Start ${days} days free`,
      yearly: (price: string) => `Pay ${price} a year`,
      once: (price: string) => `Pay ${price} once`,
    },
    reminder: {
      title: 'Your Owlofi trial is ending',
      body: (date: string) =>
        `Your free trial ends on ${date}. You will be charged then unless you have cancelled.`,
      promise: (date: string) =>
        `We will remind you on ${date}, before the trial ends.`,
      off: 'Notifications are off, so Owlofi cannot remind you before the trial ends.',
      turnOn: 'Turn on the reminder',
    },
    plan: {
      title: 'You have Pro',
      endedTitle: 'Your Pro has ended',
      trial: (date: string) =>
        `Your free trial ends on ${date}. You will be charged then unless you cancel.`,
      trialCancelled: (date: string) =>
        `Your trial is cancelled and you will not be charged. Every window stays open until ${date}.`,
      renews: (date: string) => `Your plan renews on ${date}.`,
      cancelled: (date: string) =>
        `Your plan is cancelled. Every window stays open until ${date}.`,
      lifetime: 'Every window is yours. Nothing more to pay.',
      unconfirmed:
        'Owlofi could not check your plan yet. Every window stays open for now. Connect to the internet when you can.',
      ended: 'Your levels are saved for when you come back.',
    },
    manage: 'Manage or cancel in the store',
    restore: 'Restore purchases',
    terms: 'Terms and privacy',
    loading: 'Asking the store for prices…',
    noPrices:
      'The store did not answer. Check your connection and try again. What you already have keeps working.',
    retry: 'Try again',
    pending:
      'Your payment is waiting for approval. Pro opens by itself once it goes through. If you cancelled the payment, tap Restore purchases.',
    working: 'Waiting for the store…',
    messages: {
      bought: 'Pro is open. Every window now plays all night.',
      restored: 'Your purchase is back. Every window is open.',
      'nothing-to-restore':
        'No active purchase was found for this store account.',
      'not-open-yet':
        'The store accepted the payment, but Pro is not open yet. Tap Restore purchases in a minute.',
      'already-owned':
        'This store account already has Pro. Tap Restore purchases.',
      offline:
        'The store could not be reached. If you were charged, connect and tap Restore purchases.',
      'not-allowed': 'This phone or account is not allowed to make purchases.',
      failed:
        'The purchase did not go through. If you were charged, tap Restore purchases.',
    },
  },
  legal: {
    title: 'Terms and privacy',
    back: 'Back',
    contact: {
      title: 'Contact',
      body: (address: string) =>
        `Questions, or to have your purchase record deleted: ${address}`,
    },
    sections: [
      {
        title: 'What you buy',
        body: 'Owlofi Pro opens every window in the app, including windows added later. Rain on the Window is free. Pro comes as a yearly plan or a single lifetime payment. Prices are shown in your currency before you buy.',
      },
      {
        title: 'Free trial and renewal',
        body: 'If a free trial is offered, you are charged when it ends unless you cancel first. A yearly plan renews at the price shown until you cancel. When a plan ends, sound that is already playing goes on, and Pro windows lock the next time you start one.',
      },
      {
        title: 'Cancelling and refunds',
        body: 'Purchases are handled by the store you installed Owlofi from. Cancel in the subscription settings of that store. Removing the app does not cancel a plan. Refunds follow the rules of the store and the law where you live.',
      },
      {
        title: 'What Owlofi is not',
        body: 'Owlofi plays music and sounds. It is not a medical product and does not treat any condition.',
      },
      {
        title: 'What stays on your phone',
        body: 'Your levels, last window, playback log and purchase status are kept on this phone. Removing the app deletes them. There is no account, no ads and no tracking, and Owlofi never uses the microphone, your location or your contacts.',
      },
      {
        title: 'What is sent when you use Pro',
        body: 'When you open the Pro screen, or once you have bought Pro, Owlofi contacts the store and RevenueCat, the service that checks purchases for us. RevenueCat receives a random ID, your Owlofi purchases, and technical details such as app version, phone system, language, country and IP address. Owlofi never sees your card or your name.',
      },
      {
        title: 'Reminders',
        body: 'The reminder before a trial ends is made on your phone. No server sends it.',
      },
    ],
  },
  demoStore: {
    title: 'Demo store',
    intro:
      'Development only. Choose what the pretend store answers. This does not test the real store.',
    answer: 'Next purchase',
    offline: 'Connection',
    online: 'Online',
    noConnection: 'Offline',
    approve: 'Approve the waiting payment',
    expire: 'End the plan now',
    cancelPlan: 'Cancel renewal',
    clear: 'Forget all purchases',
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
