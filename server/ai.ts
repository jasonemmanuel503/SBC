import { GoogleGenAI } from '@google/genai';

export interface LessonPrepInput {
  section: 'secondary' | 'primary' | 'nursery';
  className: string;
  subject: string;
  topic: string;
  durationPeriods: number;
  language: 'en' | 'fr';
  competencyFocus?: string;
  notes?: string;
}

export interface GeneratedLessonPlan {
  title: string;
  objectives: string[];
  competencyTargeted: string;
  materials: string[];
  stages: Array<{
    phase: string;
    durationMinutes: number;
    teacherActivity: string;
    learnerActivity: string;
  }>;
  assessmentQuestions: string[];
  homework: string;
  bilingualKeyTerms: Array<{ en: string; fr: string }>;
}

const LESSON_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    objectives: { type: 'array', items: { type: 'string' } },
    competencyTargeted: { type: 'string' },
    materials: { type: 'array', items: { type: 'string' } },
    stages: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          phase: { type: 'string' },
          durationMinutes: { type: 'integer' },
          teacherActivity: { type: 'string' },
          learnerActivity: { type: 'string' },
        },
        required: ['phase', 'durationMinutes', 'teacherActivity', 'learnerActivity'],
      },
    },
    assessmentQuestions: { type: 'array', items: { type: 'string' } },
    homework: { type: 'string' },
    bilingualKeyTerms: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          en: { type: 'string' },
          fr: { type: 'string' },
        },
        required: ['en', 'fr'],
      },
    },
  },
  required: [
    'title',
    'objectives',
    'competencyTargeted',
    'materials',
    'stages',
    'assessmentQuestions',
    'homework',
    'bilingualKeyTerms',
  ],
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function generateLessonPrep(input: LessonPrepInput): Promise<GeneratedLessonPlan> {
  const ai = getAiClient();
  const totalMinutes = Math.max(30, input.durationPeriods * 45);
  const langLabel = input.language === 'fr' ? 'French' : 'English';

  const systemInstruction = [
    'You are an experienced Cameroon curriculum specialist supporting teachers using the Competency-Based Approach (CBA / APC).',
    `Write the entire lesson plan in ${langLabel}, while providing helpful bilingual EN/FR key terms.`,
    'Ensure stage durations sum accurately to the total lesson minutes.',
    'Keep activities realistic for low-resource Cameroon classrooms (chalkboard, notebooks, real-life local examples).',
  ].join(' ');

  const prompt = [
    `Section: ${input.section}`,
    `Class: ${input.className}`,
    `Subject: ${input.subject}`,
    `Topic: ${input.topic}`,
    `Duration: ${input.durationPeriods} period(s) (${totalMinutes} minutes total; 1P = 45 min)`,
    input.competencyFocus ? `Competency focus: ${input.competencyFocus}` : '',
    input.notes ? `Additional context: ${input.notes}` : '',
    'Produce a structured, classroom-ready lesson plan.',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: LESSON_PLAN_SCHEMA,
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Empty response received from lesson prep service.');
  }

  return JSON.parse(rawText) as GeneratedLessonPlan;
}
