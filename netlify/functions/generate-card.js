// generate-card.js
// GET /.netlify/functions/generate-card?lang=es  ->  { "cardText": "...", "lang": "es" }
// Without ?lang= it answers in English, as before.
const { GoogleGenAI } = require('@google/genai');

const MODEL = 'gemini-3.5-flash-lite'; // gemini-2.5-flash was retired on 1 December 2026

const LANGUAGES = {
  en: 'English', lv: 'Latvian', es: 'Spanish', fr: 'French',
  de: 'German', pt: 'Brazilian Portuguese', it: 'Italian',
};

// Picked at random for each request, so that the ideas do not all sound alike
const ANGLES = ['a place', 'a profession', 'an everyday object', 'an animal', 'a time in history', 'a feeling',
  'a sport', 'the weather', 'a kitchen', 'a strange user', 'money', 'a sound', 'travel', 'a mistake', 'science'];

const prompt = (language, angle) =>
  `Write one unique, creative constraint or unexpected idea starter for a design thinking workshop, inspired by ${angle}. ` +
  `Write it directly in natural, correct ${language}, as a native speaker would say it, not as a translation. ` +
  'Maximum 7 words. A standalone phrase in the imperative, concise, specific and actionable. ' +
  "Professional yet surprising, suitable for schools (in English for example: 'Involve a quantum computer' or 'Be inspired by the chaos of a toddler's room'). " +
  'Reply with the phrase only: no quotation marks, no full stop, no explanation.';

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET',
};
const fail = (error) => ({ statusCode: 500, headers, body: JSON.stringify({ error }) });

exports.handler = async (event) => {
  if (!process.env.GEMINI_API_KEY) return fail('API Key not configured.');

  const asked = (event.queryStringParameters || {}).lang;
  const lang = Object.prototype.hasOwnProperty.call(LANGUAGES, asked) ? asked : 'en';
  const angle = ANGLES[Math.floor(Math.random() * ANGLES.length)];

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: 'user', parts: [{ text: prompt(LANGUAGES[lang], angle) }] }],
      config: { temperature: 0.9, maxOutputTokens: 2048 },
    });
    if (!response.text) {
      console.error('Gemini API: empty response', JSON.stringify(response));
      return fail('Gemini response was empty or blocked (e.g., safety filtering).');
    }
    return {
      statusCode: 200,
      headers: {
        ...headers,
        // Everyone who asks in the same language within 20 seconds shares one answer.
        // This keeps the Gemini bill low even if the page goes viral.
        'Cache-Control': 'no-store',
        'Netlify-CDN-Cache-Control': 'public, durable, max-age=20',
        'Netlify-Vary': 'query=lang',
      },
      body: JSON.stringify({ cardText: response.text.trim(), lang }),
    };
  } catch (error) {
    console.error('Gemini API Error:', error.message || error);
    return fail('Failed to generate card content due to a server error.');
  }
};
