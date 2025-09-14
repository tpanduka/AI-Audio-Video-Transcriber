import React, { useState, useCallback, useEffect } from 'react';
import { AppStatus } from '../types';
import { transcribeFile } from '../services/geminiService';
import { FileUpload } from './FileUpload';
import { TranscriptionDisplay } from './TranscriptionDisplay';
import { LoadingSpinner } from './LoadingSpinner';
import { AudioRecorder } from './AudioRecorder';

const readFileAsBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64String = (reader.result as string).split(',')[1];
      resolve(base64String);
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
};

interface ParsedError {
  title: string;
  message: string;
  rawError: string;
}

const parseErrorMessage = (error: unknown): ParsedError => {
  const rawError = error instanceof Error ? error.message : String(error);

  if (rawError.includes('API key not valid')) {
    return {
      title: 'Authentication Error',
      message: 'The provided API Key is invalid or has expired. Please check your environment configuration and ensure the API key is correct.',
      rawError,
    };
  }
  if (rawError.includes('Request payload size exceeds the limit')) {
    return {
      title: 'File Too Large',
      message: 'The uploaded file is too large for the API to process. Please try a smaller file, ideally under 200MB, or shorten the duration to under 15 minutes.',
      rawError,
    };
  }
  if (rawError.includes('unsupported file format') || rawError.includes('Invalid MIME type')) {
    return {
      title: 'Unsupported File Format',
      message: "The format of the uploaded file is not supported. Please use a common format like MP3, WAV, M4A for audio, or MP4, MOV, WebM for video.",
      rawError,
    };
  }
  if (rawError.includes('Failed to fetch')) {
    return {
      title: 'Network Connection Error',
      message: 'Could not connect to the AI service. Please check your internet connection and try again.',
      rawError,
    };
  }
  if (rawError.includes('deadline exceeded')) {
    return {
      title: 'Processing Timeout',
      message: 'The request took too long to process, which can happen with very long or complex files. Please try a shorter media file.',
      rawError,
    };
  }
  if (rawError.includes('audio with no speech')) {
      return {
          title: "No Speech Detected",
          message: "We couldn't detect any speech in the provided audio. Please upload a file with clear spoken content.",
          rawError
      }
  }

  return {
    title: 'Transcription Failed',
    message: "We couldn't process your file. Please ensure it has clear audio, is not corrupted, and try again.",
    rawError,
  };
};


export const Transcriber: React.FC = () => {
    const [status, setStatus] = useState<AppStatus>(AppStatus.Idle);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [transcription, setTranscription] = useState<string>('');
    const [error, setError] = useState<ParsedError | null>(null);
    const [loadingMessage, setLoadingMessage] = useState('Preparing your file...');
  
    useEffect(() => {
      let interval: ReturnType<typeof setInterval>;
      if (status === AppStatus.Processing) {
        const messages = [
          "Analyzing media...",
          "Extracting audio track...",
          "Sending to AI for transcription...",
          "This may take a moment for larger files...",
          "Finalizing the transcript..."
        ];
        let messageIndex = 0;
        setLoadingMessage(messages[messageIndex]);
        interval = setInterval(() => {
          messageIndex = (messageIndex + 1) % messages.length;
          setLoadingMessage(messages[messageIndex]);
        }, 3000);
      }
      return () => clearInterval(interval);
    }, [status]);
  
    const handleFileSelect = async (file: File) => {
      setSelectedFile(file);
      setStatus(AppStatus.Processing);
      setError(null);
  
      try {
        const base64Data = await readFileAsBase64(file);
        const result = await transcribeFile(file, base64Data);
        setTranscription(result);
        setStatus(AppStatus.Success);
      } catch (err) {
        setError(parseErrorMessage(err));
        setStatus(AppStatus.Error);
      }
    };
  
    const resetState = useCallback(() => {
      setStatus(AppStatus.Idle);
      setSelectedFile(null);
      setTranscription('');
      setError(null);
      setLoadingMessage('Preparing your file...');
    }, []);
  
    const renderContent = () => {
      switch (status) {
        case AppStatus.Processing:
          return <LoadingSpinner message={loadingMessage} />;
        case AppStatus.Success:
          return <TranscriptionDisplay transcription={transcription} fileName={selectedFile?.name || 'transcription.txt'} onReset={resetState} />;
        case AppStatus.Error:
          return (
            <div className="text-center bg-red-900/50 border border-red-500 p-8 rounded-xl max-w-2xl mx-auto shadow-lg">
              <h2 className="text-2xl font-bold text-red-300 mb-4">{error?.title}</h2>
              <p className="text-red-200 mb-6 text-lg">
                {error?.message}
              </p>
  
              {error?.rawError && (
                  <details className="mb-6 text-sm text-gray-400 text-left bg-gray-900/50 p-3 rounded-lg">
                      <summary className="cursor-pointer font-medium text-gray-300 hover:text-white">Show Technical Details</summary>
                      <p className="mt-2 font-mono break-words">{error.rawError}</p>
                  </details>
              )}
  
              <button
                onClick={resetState}
                className="mt-4 px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50"
              >
                Try Another File
              </button>
            </div>
          );
        case AppStatus.Idle:
        default:
          return (
            <div className="w-full max-w-2xl mx-auto">
              <FileUpload onFileSelect={handleFileSelect} disabled={false} />
              <div className="flex items-center my-6">
                <div className="flex-grow border-t border-gray-600"></div>
                <span className="flex-shrink mx-4 text-gray-400 font-semibold">OR</span>
                <div className="flex-grow border-t border-gray-600"></div>
              </div>
              <AudioRecorder onRecordingComplete={handleFileSelect} disabled={false} />
            </div>
          );
      }
    };

    return <>{renderContent()}</>;
}