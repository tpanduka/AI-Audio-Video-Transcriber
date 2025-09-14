import React, { useState, useEffect, useCallback } from 'react';
import { AppStatus } from '../types';
import { generateSubtitles } from '../services/geminiService';
import { FileUpload } from './FileUpload';
import { LoadingSpinner } from './LoadingSpinner';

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

const languages = [
    { code: 'en', name: 'English' },
    { code: 'es', name: 'Spanish' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' },
    { code: 'it', name: 'Italian' },
    { code: 'pt', name: 'Portuguese' },
    { code: 'ja', name: 'Japanese' },
    { code: 'ko', name: 'Korean' },
    { code: 'zh', name: 'Mandarin Chinese' },
    { code: 'ru', name: 'Russian' },
    { code: 'ar', name: 'Arabic' },
    { code: 'hi', name: 'Hindi' },
    { code: 'si', name: 'Sinhala' },
];

const DownloadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
);

const ResetIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h5M20 20v-5h-5M4 20h5v-5M20 4h-5v5" />
    </svg>
);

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
      title: 'Video File Too Large',
      message: 'The uploaded video is too large for the API to process. Please try a smaller file, ideally under 200MB, or shorten the duration to under 15 minutes.',
      rawError,
    };
  }
  if (rawError.includes('unsupported file format') || rawError.includes('Invalid MIME type')) {
    return {
      title: 'Unsupported Video Format',
      message: "The format of the uploaded video is not supported. Please use a common format like MP4, MOV, or WebM.",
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
      message: 'The request took too long to process, which can happen with very long or complex videos. Please try a shorter video file.',
      rawError,
    };
  }
  if (rawError.includes('audio with no speech')) {
    return {
        title: "No Speech Detected",
        message: "We couldn't detect any speech in the video's audio track. Please upload a video with clear spoken content.",
        rawError
    }
  }

  return {
    title: 'Subtitle Generation Failed',
    message: "We couldn't process your video. Please ensure it has a clear audio track, is not corrupted, and try again.",
    rawError,
  };
};

export const AutoSubtitler: React.FC = () => {
    const [status, setStatus] = useState<AppStatus>(AppStatus.Idle);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [subtitleLanguage, setSubtitleLanguage] = useState('English');
    const [subtitleContent, setSubtitleContent] = useState<string>('');
    const [error, setError] = useState<ParsedError | null>(null);
    const [loadingMessage, setLoadingMessage] = useState('Preparing your video...');
    
    const [videoSrc, setVideoSrc] = useState<string | null>(null);
    const [subtitleSrc, setSubtitleSrc] = useState<string | null>(null);

    useEffect(() => {
        let interval: ReturnType<typeof setInterval>;
        if (status === AppStatus.Processing) {
          const messages = [
            "Analyzing video...",
            "Generating transcription with timestamps...",
            `Translating to ${subtitleLanguage}...`,
            "Formatting subtitle file...",
            "This may take a few moments...",
            "Finalizing subtitles..."
          ];
          let messageIndex = 0;
          setLoadingMessage(messages[messageIndex]);
          interval = setInterval(() => {
            messageIndex = (messageIndex + 1) % messages.length;
            setLoadingMessage(messages[messageIndex]);
          }, 4000);
        }
        return () => clearInterval(interval);
    }, [status, subtitleLanguage]);

    const handleFileSelect = (file: File) => {
        setSelectedFile(file);
    };
    
    const handleGenerateSubtitles = async () => {
        if (!selectedFile) return;

        setStatus(AppStatus.Processing);
        setError(null);

        try {
            const base64Data = await readFileAsBase64(selectedFile);
            const result = await generateSubtitles(selectedFile, base64Data, subtitleLanguage);
            setSubtitleContent(result);
            setStatus(AppStatus.Success);

            // Create object URLs for preview
            const videoBlob = new Blob([selectedFile], { type: selectedFile.type });
            setVideoSrc(URL.createObjectURL(videoBlob));
            const subtitleBlob = new Blob([result], { type: 'text/vtt' }); // Using vtt for better browser compatibility
            setSubtitleSrc(URL.createObjectURL(subtitleBlob));

        } catch (err) {
            setError(parseErrorMessage(err));
            setStatus(AppStatus.Error);
        }
    };
    
    const resetState = useCallback(() => {
        setStatus(AppStatus.Idle);
        setSelectedFile(null);
        setSubtitleContent('');
        setError(null);
        setLoadingMessage('Preparing your video...');
        
        if (videoSrc) URL.revokeObjectURL(videoSrc);
        if (subtitleSrc) URL.revokeObjectURL(subtitleSrc);
        setVideoSrc(null);
        setSubtitleSrc(null);
    }, [videoSrc, subtitleSrc]);

    // Cleanup object URLs on component unmount
    useEffect(() => {
        return () => {
            if (videoSrc) URL.revokeObjectURL(videoSrc);
            if (subtitleSrc) URL.revokeObjectURL(subtitleSrc);
        };
    }, [videoSrc, subtitleSrc]);

    const handleDownload = () => {
        if (!subtitleContent || !selectedFile) return;
        const blob = new Blob([subtitleContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const fileName = selectedFile.name.split('.').slice(0, -1).join('.');
        const langCode = languages.find(l => l.name === subtitleLanguage)?.code || 'sub';
        a.download = `${fileName}.${langCode}.srt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const renderIdleState = () => (
        <div className="w-full max-w-2xl mx-auto flex flex-col items-center space-y-6">
            <FileUpload onFileSelect={handleFileSelect} disabled={false} accept="video/*" />
            {selectedFile && (
                <div className="w-full text-center bg-gray-800 p-4 rounded-lg">
                    <p className="font-semibold text-gray-200">Selected: <span className="font-mono text-blue-400">{selectedFile.name}</span></p>
                </div>
            )}
            <div className="w-full flex flex-col items-center space-y-4">
                <label htmlFor="language-select" className="text-lg font-semibold text-gray-200">
                    Select Subtitle Language
                </label>
                <select 
                    id="language-select"
                    value={subtitleLanguage}
                    onChange={(e) => setSubtitleLanguage(e.target.value)}
                    className="w-full max-w-xs bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                    {languages.map(lang => (
                        <option key={lang.code} value={lang.name}>{lang.name}</option>
                    ))}
                </select>
            </div>
            <button
                onClick={handleGenerateSubtitles}
                disabled={!selectedFile}
                className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50"
            >
                Generate Subtitles
            </button>
        </div>
    );

    const renderSuccessState = () => (
        <div className="w-full max-w-4xl mx-auto bg-gray-800/50 rounded-xl shadow-lg p-6 flex flex-col space-y-4">
            <h2 className="text-2xl font-bold text-center text-gray-100">Subtitles Generated Successfully!</h2>
            {videoSrc && subtitleSrc && (
                <div className="bg-black rounded-lg overflow-hidden border border-gray-700">
                    <video controls src={videoSrc} className="w-full max-h-[60vh]">
                        <track 
                            src={subtitleSrc} 
                            kind="subtitles" 
                            srcLang={languages.find(l => l.name === subtitleLanguage)?.code} 
                            label={subtitleLanguage} 
                            default 
                        />
                        Your browser does not support the video tag.
                    </video>
                </div>
            )}
            <div className="flex flex-col sm:flex-row justify-center items-center space-y-2 sm:space-y-0 sm:space-x-4 pt-4">
                <button onClick={handleDownload} className="flex items-center justify-center w-full sm:w-auto px-6 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition-colors duration-300">
                    <DownloadIcon /> Download .srt
                </button>
                <button onClick={resetState} className="flex items-center justify-center w-full sm:w-auto px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white font-semibold rounded-lg transition-colors duration-300">
                    <ResetIcon /> Process Another Video
                </button>
            </div>
        </div>
    );

    const renderErrorState = () => (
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
            Try Another Video
          </button>
        </div>
    );

    switch (status) {
        case AppStatus.Processing:
          return <LoadingSpinner message={loadingMessage} />;
        case AppStatus.Success:
          return renderSuccessState();
        case AppStatus.Error:
          return renderErrorState();
        case AppStatus.Idle:
        default:
          return renderIdleState();
    }
}