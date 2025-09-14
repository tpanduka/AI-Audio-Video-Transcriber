import { GoogleGenAI } from "@google/genai";

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Transcribes an audio or video file using the Gemini API.
 * @param file The file to transcribe.
 * @param base64Data The base64 encoded data of the file.
 * @returns The transcribed text as a string.
 */
export async function transcribeFile(file: File, base64Data: string): Promise<string> {
  try {
    const filePart = {
      inlineData: {
        mimeType: file.type,
        data: base64Data,
      },
    };

    const textPart = {
      text: "Transcribe the audio from the provided file, identifying and labeling different speakers (e.g., Speaker 1, Speaker 2). The file could be audio-only or a video with audio. Provide only the transcribed text with speaker labels, without any additional commentary or formatting.",
    };

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: [filePart, textPart] },
    });
    
    return response.text.trim();
  } catch (error) {
    console.error("Error during transcription:", error);
    // FIX: Instead of returning an error string, re-throw the error to be handled by the caller.
    // This makes error handling more robust and conventional.
    throw error;
  }
}

/**
 * Generates subtitles for a video file in the specified language.
 * @param file The video file.
 * @param base64Data The base64 encoded data of the video file.
 * @param language The target language for the subtitles (e.g., "Spanish").
 * @returns The subtitles in SRT format as a string.
 */
export async function generateSubtitles(file: File, base64Data: string, language: string): Promise<string> {
  try {
    const filePart = {
      inlineData: {
        mimeType: file.type,
        data: base64Data,
      },
    };

    const textPart = {
      text: `You are an expert subtitle generator. Your task is to create subtitles for the provided video in ${language}.
1. First, transcribe the audio from the video, identifying the start and end times for each spoken phrase.
2. Translate the transcription into ${language}. If the original language is already ${language}, ensure the transcription is accurate.
3. Format the final translated text into the SubRip Text (.srt) format.
4. Ensure the timestamps are accurate and follow the \`HH:MM:SS,ms\` format precisely.
5. Only output the raw SRT content. Do not include any extra explanations, introductory text, code blocks, or markdown formatting. The output should be ready to be saved as a .srt file directly.`,
    };

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: [filePart, textPart] },
    });
    
    // Clean up the response to ensure it's valid SRT
    // The model might occasionally wrap the output in markdown code blocks (```srt ... ```)
    const srtContent = response.text.trim().replace(/^```srt\n|```$/g, '');
    return srtContent;
  } catch (error) {
    console.error("Error during subtitle generation:", error);
    throw error;
  }
}
