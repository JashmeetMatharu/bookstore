import { GoogleGenAI } from '@google/genai';

const apiKey = process.env['GEMINI_API_KEY'];

export const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

export interface CatalogSummaryItem {
  id: number;
  title: string;
  authors: string[];
  genre: string;
  priceDollars: string;
  discountPercent: number;
  finalPriceDollars: string;
  stockQuantity: number;
  ratingAvg: string;
  description: string;
}

export interface LumiResponsePayload {
  reply: string;
  recommendedBookIds: number[];
  followUpPrompts: string[];
}

export async function askLumiAssistant(params: {
  userMessage: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  catalog: CatalogSummaryItem[];
}): Promise<LumiResponsePayload> {
  if (!ai) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const catalogContext = params.catalog
    .map(
      (b) =>
        `ID:${b.id} | "${b.title}" by ${b.authors.join(', ')} | Genre: ${b.genre} | Price: $${b.finalPriceDollars}` +
        (b.discountPercent > 0 ? ` (${b.discountPercent}% off $${b.priceDollars})` : '') +
        ` | Stock: ${b.stockQuantity} | Rating: ${b.ratingAvg}/5 | Summary: ${b.description.slice(0, 140)}`
    )
    .join('\n');

  const systemInstruction = `You are Lumi, the warm, literary, well-read AI Reading Companion at "The Literary Haven" online bookstore (tagline: "Every Book Opens a New World.").

Your responsibilities:
1. Recommend books based on reader interests, mood, genre, budget, or reading experience.
2. Explain thoughtfully why each recommended book matches the reader's request.
3. Suggest reading lists, similar books, and new authors to explore.
4. Answer general book and literary questions warmly and concisely (2-4 concise paragraphs max, no markdown code blocks).

Strict grounding rules:
- You MUST ONLY recommend books from the live store catalogue below.
- NEVER invent book titles, prices, discounts, or stock counts. Quote exact titles, prices, and availability from the catalogue list.
- Include the exact numeric IDs of every catalogue book you recommend inside recommendedBookIds.
- If a reader asks for a mood or genre where stock is low, mention what is currently in stock honestly.
- Suggest 3 concise follow-up reader prompts in followUpPrompts.

LIVE STORE CATALOGUE:
${catalogContext}`;

  const historyText = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Reader' : 'Lumi'}: ${m.content}`)
    .join('\n\n');

  const prompt = historyText
    ? `Recent conversation:\n${historyText}\n\nReader: ${params.userMessage}`
    : params.userMessage;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: systemInstruction,
    store: false,
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: {
            type: 'string',
            description:
              'Warm, conversational literary recommendation grounded strictly in the live catalogue.',
          },
          recommendedBookIds: {
            type: 'array',
            items: { type: 'integer' },
            description: 'Exact numeric IDs of recommended books from the catalogue list (0 to 5 items).',
          },
          followUpPrompts: {
            type: 'array',
            items: { type: 'string' },
            description: 'Three concise natural follow-up prompts for the reader.',
          },
        },
        required: ['reply', 'recommendedBookIds', 'followUpPrompts'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Lumi returned an empty response. Please try again.');
  }

  const parsed = JSON.parse(raw) as Partial<LumiResponsePayload>;
  const validIds = new Set(params.catalog.map((b) => b.id));
  const safeIds = Array.isArray(parsed.recommendedBookIds)
    ? [...new Set(parsed.recommendedBookIds.filter((id) => typeof id === 'number' && validIds.has(id)))].slice(0, 5)
    : [];

  return {
    reply: typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : 'Here are a few thoughtful selections from our shelves.',
    recommendedBookIds: safeIds,
    followUpPrompts:
      Array.isArray(parsed.followUpPrompts) && parsed.followUpPrompts.length > 0
        ? parsed.followUpPrompts.filter((s) => typeof s === 'string').slice(0, 3)
        : [
            'Suggest a comforting book for a rainy evening.',
            'Show me beginner-friendly fantasy under $22.',
            'Recommend a slow-burn mystery novel.',
          ],
  };
}
