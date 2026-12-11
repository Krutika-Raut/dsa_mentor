export const mentorModes = {
  Hint: 'Give one progressive hint and a question I can try next. Wait for my attempt before giving more detail.',
  Explain: 'Explain the concept in beginner-friendly language with a small dry run.',
  Debug: 'Review the code for syntax and logic issues. Identify a concrete failing input if possible.',
  Optimize: 'Analyze time and space complexity. Compare the current approach with an improved approach.',
  Interview: 'Act as a coding interviewer. Ask one technical follow-up and let me reason through it.',
} as const;

export type MentorMode = keyof typeof mentorModes;
