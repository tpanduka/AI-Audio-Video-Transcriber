
import React, { useState } from 'react';
import { Transcriber } from './components/Transcriber';
import { AutoSubtitler } from './components/AutoSubtitler';

const App: React.FC = () => {
  const [activeFeature, setActiveFeature] = useState<'transcriber' | 'subtitler'>('transcriber');

  // A subtle, URL-encoded SVG background pattern for a high-tech feel.
  const backgroundPattern = "url(\"data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' width='100%25' height='100%25'%3e%3cdefs%3e%3cpattern id='p' patternUnits='userSpaceOnUse' width='25' height='25' patternTransform='rotate(45)'%3e%3cpath d='M12.5 0 L25 12.5 L12.5 25 L0 12.5 Z' stroke-width='1.5' stroke='%231f2937' fill='none'/%3e%3c/pattern%3e%3c/defs%3e%3crect width='100%25' height='100%25' fill='url(%23p)'/%3e%3c/svg%3e\")";

  // Combine the pattern with a radial glow for a dynamic effect.
  const backgroundStyles = {
    backgroundImage: `${backgroundPattern}, radial-gradient(ellipse at center, rgba(30, 64, 175, 0.15) 0%, transparent 60%)`,
  };

  const getButtonClasses = (feature: 'transcriber' | 'subtitler') => {
    const baseClasses = 'px-6 py-3 text-lg font-bold rounded-t-lg transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50';
    if (activeFeature === feature) {
      return `${baseClasses} bg-gray-800/50 text-blue-400 border-b-2 border-blue-400`;
    }
    return `${baseClasses} text-gray-400 hover:bg-gray-800/20 hover:text-white`;
  };

  const renderHeader = () => {
    switch (activeFeature) {
      case 'subtitler':
        return {
          title: <>AI Video <span className="text-blue-400">Subtitler</span></>,
          description: "Upload a video file and select a language to automatically generate and add subtitles."
        };
      case 'transcriber':
      default:
        return {
          title: <>AI Audio & Video <span className="text-blue-400">Transcriber</span></>,
          description: "Upload any audio or video file, or record audio directly, to get a high-quality text transcript—complete with speaker labels—in seconds."
        };
    }
  };

  const { title, description } = renderHeader();

  return (
    <div 
      className="relative overflow-hidden min-h-screen bg-gray-900 flex flex-col items-center justify-center p-4"
      style={backgroundStyles}
    >
      <header className="text-center mb-8 z-10">
        <h1 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight">
          {title}
        </h1>
        <p className="mt-2 text-lg text-gray-400 max-w-3xl mx-auto">
          {description}
        </p>
      </header>
      
      <div className="flex justify-center mb-8 border-b border-gray-700 w-full max-w-4xl mx-auto z-10">
        <button onClick={() => setActiveFeature('transcriber')} className={getButtonClasses('transcriber')}>
          Transcriber
        </button>
        <button onClick={() => setActiveFeature('subtitler')} className={getButtonClasses('subtitler')}>
          Auto Subtitler
        </button>
      </div>

      <main className="w-full flex-grow flex items-center justify-center z-10">
        {activeFeature === 'transcriber' && <Transcriber />}
        {activeFeature === 'subtitler' && <AutoSubtitler />}
      </main>
      
      <footer className="w-full max-w-5xl mx-auto text-center py-4 text-gray-500 text-sm z-10 flex flex-col sm:flex-row justify-between items-center gap-2 px-4">
        <p>&copy; {new Date().getFullYear()} E-Tech MultiSolutions</p>
        <p className="font-semibold">Powered by Gemini API</p>
        <p>Version 1.0.0</p>
      </footer>
    </div>
  );
};

export default App;
