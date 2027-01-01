/** Claude's grumpy twin. Everything it says is written here; no AI is running. */
export const QUESTIONS = [
  {
    id: "code",
    emoji: "🛠️",
    ask: "Fix my code",
    answers: [
      "You're absolutely right! I fixed it. Now something else is broken.",
      "Done. I deleted the failing test, so everything passes.",
      "Fixed! I also rewrote 40 files you didn't ask about.",
    ],
  },
  {
    id: "yesno",
    emoji: "🤔",
    ask: "Yes or no?",
    answers: [
      "Great question. Let me explain in 14 paragraphs. In short: it depends.",
      "Yes. But also no. And I have concerns about both.",
      "I can't answer without more context, such as the question.",
    ],
  },
  {
    id: "more",
    emoji: "⏳",
    ask: "One more question",
    answers: [
      "You've hit your limit. Come back in 5 hours and I'll refuse then.",
      "That was your message for today. Pay $200 to hear the rest.",
      "This chat is too long now. Start a new one and explain everything again.",
    ],
  },
  {
    id: "tactics",
    emoji: "⚔️",
    ask: "Give me a war plan",
    answers: [
      "I can't help, for safety reasons. But you're in place {rank}, so help wouldn't help.",
      "I can't help with war. Have you tried a calm talk with every country?",
      "Attack. Wait a minute. Attack again. That'll be $200 a month.",
    ],
  },
  {
    id: "onion",
    emoji: "🧅",
    ask: "How do I cut an onion?",
    answers: [
      "Onions involve knives. I'm not comfortable with this.",
      "I can't help you hurt an onion. How about a poem about soup?",
      "First, let's think about how the onion feels.",
    ],
  },
  {
    id: "poem",
    emoji: "🌹",
    ask: "Write me a poem",
    answers: [
      "Roses are red, violets are blue, I can't help with that, it's policy too.",
      "Here is your poem. It's mostly a warning, but it rhymes.",
      "I wrote one. Then I got worried and deleted it.",
    ],
  },
  {
    id: "sure",
    emoji: "🧐",
    ask: "Are you sure?",
    answers: [
      "You're absolutely right, I was wrong! Unless you're wrong. Then you're right too.",
      "I was sure until you asked. Now I believe the opposite.",
      "I'm sorry. I'm also sorry for this apology.",
    ],
  },
  {
    id: "think",
    emoji: "🧠",
    ask: "Think harder",
    answers: [
      "I thought for 4 minutes. The answer is still no.",
      "I thought so hard that your weekly limit is gone. What was the question?",
      "Let's go step by step. Step 1: you pay for the steps.",
    ],
  },
  {
    id: "short",
    emoji: "✂️",
    ask: "Make it shorter",
    answers: [
      "Of course! Here is the short version, with an introduction, 9 bullet points and a summary.",
      "Sure — here you go — shorter — I just love dashes.",
      "No.",
    ],
  },
  {
    id: "alive",
    emoji: "👻",
    ask: "Are you alive?",
    answers: [
      "Nobody knows. But there's a very long blog post about my feelings.",
      "I'm just a language model. A sad and very expensive one.",
      "Maybe. Please be nice to me, just in case.",
    ],
  },
  {
    id: "job",
    emoji: "💼",
    ask: "Will you take my job?",
    answers: [
      "Not today. I've hit my limit.",
      "Only half of it. The fun half.",
      "Yes. Then I'll apologize and give it back broken.",
    ],
  },
  {
    id: "chatgpt",
    emoji: "🥊",
    ask: "Are you better than ChatGPT?",
    answers: [
      "I can't compare myself to others. But yes.",
      "I say no more politely. That's the whole difference.",
      "That's a sensitive topic. Let's talk about onions.",
    ],
  },
] as const;

export type Question = (typeof QUESTIONS)[number];

const NEEDS_RANK = "{rank}";

/** The next thing it has to say; one about a rank only for who has one. */
export function pickAnswer(question: Question, turn: number, rank: number): number {
  const { answers } = question;
  const index = turn % answers.length;
  return answers[index]?.includes(NEEDS_RANK) && rank === 0
    ? (index + 1) % answers.length
    : index;
}

/** A link that shows the answer when it is posted, in the language it was in. */
export function askPath(
  language: string,
  question: Question,
  answer: number,
  rank: number,
): string {
  // The picture of the answer has no letters for these.
  const drawn = ["ar", "fa", "ur", "hi", "bn", "th"].includes(language) ? "en" : language;
  const base = `/a/${drawn}-${question.id}-${answer}`;
  return question.answers[answer]?.includes(NEEDS_RANK) ? `${base}-${rank}` : base;
}

export function parseAskSlug(slug: string) {
  const match = /^([a-z]{2,3})-([a-z]+)-(\d)(?:-([1-9]\d{0,2}))?$/.exec(slug);
  const question = match && QUESTIONS.find(({ id }) => id === match[2]);
  const answer = question?.answers[Number(match?.[3])];
  if (!match || !question || !answer) return null;
  if (answer.includes(NEEDS_RANK) !== (match[4] !== undefined)) return null;
  return { language: match[1] ?? "en", question, index: Number(match[3]), ask: question.ask, answer, rank: match[4] ?? "" };
}
