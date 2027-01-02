/** What each key is for and how to get it. Each step has a drawing in KeyDemo.jsx: keep both in line with the providers' own pages. */
export const GUIDES = [
  {
    kind: 'groq',
    name: 'Groq',
    field: 'Groq key',
    placeholder: 'gsk_…',
    link: ['https://console.groq.com/keys', 'Open Groq'],
    steps: [
      'Open Groq with the link below and sign in. Then press “Create API Key”.',
      'Type any name, like Cognote. If it asks about expiry, choose no expiration. Then press “Submit”.',
      'Copy the key and paste it above. Groq shows it only once.',
    ],
  },
  {
    kind: 'gemini',
    name: 'Gemini',
    field: 'Gemini key',
    placeholder: 'Paste your key',
    link: ['https://aistudio.google.com/apikey', 'Open Google AI Studio'],
    steps: [
      'Open Google AI Studio with the link below and sign in. Then press “Create API key”.',
      'Type any name and keep the project it offers. Then press “Create key”.',
      'Press “Copy key” and paste it above.',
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
      'Open Neon with the link below and sign up. Create a project just for Cognote, with the region Singapore.',
      'Open the project and press “Connect” at the top.',
      'Press “Show password” first. With the stars (****) the line does not work.',
      'Now press “Copy snippet” and paste the whole line above.',
    ],
    note: 'Treat this line like a password. Cognote only uses its own “cognote” area in the database.',
  },
];
