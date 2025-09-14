
import React, { useState } from 'react';

interface TranscriptionDisplayProps {
  transcription: string;
  fileName: string;
  onReset: () => void;
}

const CopyIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
);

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

export const TranscriptionDisplay: React.FC<TranscriptionDisplayProps> = ({ transcription, fileName, onReset }) => {
  const [copyButtonText, setCopyButtonText] = useState('Copy Text');

  const handleCopy = () => {
    navigator.clipboard.writeText(transcription);
    setCopyButtonText('Copied!');
    setTimeout(() => setCopyButtonText('Copy Text'), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([transcription], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName.split('.').slice(0, -1).join('.')}_transcription.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full max-w-4xl mx-auto bg-gray-800/50 rounded-xl shadow-lg p-6 flex flex-col space-y-4">
      <h2 className="text-2xl font-bold text-center text-gray-100">Transcription Result</h2>
      <div className="bg-gray-900 rounded-lg p-4 h-96 overflow-y-auto border border-gray-700">
        <p className="text-gray-300 whitespace-pre-wrap font-mono">{transcription}</p>
      </div>
      <div className="flex flex-col sm:flex-row justify-center items-center space-y-2 sm:space-y-0 sm:space-x-4 pt-4">
        <button onClick={handleCopy} className="flex items-center justify-center w-full sm:w-auto px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors duration-300">
          <CopyIcon /> {copyButtonText}
        </button>
        <button onClick={handleDownload} className="flex items-center justify-center w-full sm:w-auto px-6 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition-colors duration-300">
          <DownloadIcon /> Download .txt
        </button>
        <button onClick={onReset} className="flex items-center justify-center w-full sm:w-auto px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white font-semibold rounded-lg transition-colors duration-300">
          <ResetIcon /> Transcribe Another
        </button>
      </div>
    </div>
  );
};
