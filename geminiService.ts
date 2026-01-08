
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { SoundscapeAnalysis } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export async function analyzeContent(imageDataBase64: string): Promise<SoundscapeAnalysis> {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [
      {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: imageDataBase64,
            },
          },
          {
            text: `Analyze this image/video frame and suggest a cinematic soundscape. 
            Identify the mood, specific ambient sounds (like wind, birds, growls, rustling), and write a short, poetic narrative script (15-20 words) in Indonesian that describes the atmosphere. 
            The script should be suitable for a calm but mystical scene.
            Return the result in JSON format with properties: mood, suggestedSounds (array), narrativeScript, themeColor (hex).`
          }
        ]
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          mood: { type: Type.STRING },
          suggestedSounds: { 
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          narrativeScript: { type: Type.STRING },
          themeColor: { type: Type.STRING },
        },
        required: ["mood", "suggestedSounds", "narrativeScript", "themeColor"]
      }
    }
  });

  return JSON.parse(response.text || '{}') as SoundscapeAnalysis;
}

export async function generateNarrativeAudio(text: string): Promise<string> {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: `Bacakan dengan nada tenang dan misterius: ${text}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("Failed to generate audio content");
  return base64Audio;
}
