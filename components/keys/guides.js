/** What each key is for and how to get it. Keep the steps in line with the providers' own pages. */
export const GUIDES = [
  {
    kind: 'groq',
    name: 'Groq',
    field: 'Groq key',
    placeholder: 'gsk_…',
    link: ['https://console.groq.com/keys', 'Open Groq'],
    steps: [
      'Open Groq and sign in. Your Google account works.',
      'Press “Create API Key” and give it any name, like Cognote.',
      'If it asks when the key should expire, choose no expiration. Otherwise you will need a new key after that date.',
      'Copy the key and paste it here. Groq shows it only once.',
    ],
  },
  {
    kind: 'gemini',
    name: 'Gemini',
    field: 'Gemini key',
    placeholder: 'Paste your key',
    link: ['https://aistudio.google.com/apikey', 'Open Google AI Studio'],
    steps: [
      'Open Google AI Studio and sign in with Google. Accept the terms if it asks.',
      'Press “Create API key”. If it asks for a project, pick one or let it make a new one.',
      'Copy the key and paste it here.',
    ],
    note: 'On Google’s free plan, what you send may be used to improve its products.',
  },
  {
    kind: 'database',
    name: 'Neon',
    field: 'Neon connection string',
    placeholder: 'postgresql://…',
    link: ['https://console.neon.tech', 'Open Neon'],
    steps: [
      'Open Neon and sign up. The free plan is enough.',
      'Create a project just for Cognote. Any name is fine.',
      'Press “Connect” at the top, then “Show password”.',
      'Copy the whole line that starts with postgresql:// and paste it here.',
    ],
    note: 'Treat this line like a password. Cognote only uses its own “cognote” area in the database.',
  },
];
