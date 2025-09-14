// FIX: Implemented the full AudioRecorder component to resolve the module errors.
// This component provides functionality to record audio from the user's microphone.
import React, { useState, useRef, useEffect } from 'react';

interface AudioRecorderProps {
  onRecordingComplete: (file: File) => void;
  disabled: boolean;
}

const MicrophoneIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-14 0m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
    </svg>
);

export const AudioRecorder: React.FC<AudioRecorderProps> = ({ onRecordingComplete, disabled }) => {
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
    const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
    
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    
    // Refs for audio visualization
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const animationFrameRef = useRef<number | null>(null);

    // Function to get and set available audio devices
    const populateDeviceList = async () => {
        try {
            await navigator.mediaDevices.getUserMedia({ audio: true }); // Request permission to get labels
            const devices = await navigator.mediaDevices.enumerateDevices();
            const mics = devices.filter(device => device.kind === 'audioinput');
            setAudioDevices(mics);

            // If a mic is not selected or the selected one is gone, default to the first one.
            const isSelectedDeviceAvailable = mics.some(d => d.deviceId === selectedDeviceId);
            if (mics.length > 0 && !isSelectedDeviceAvailable) {
                setSelectedDeviceId(mics[0].deviceId);
            }
        } catch (err) {
            console.error("Error enumerating devices:", err);
        }
    };
    
    useEffect(() => {
        // Populate devices on mount and listen for changes.
        populateDeviceList();
        navigator.mediaDevices.addEventListener('devicechange', populateDeviceList);

        // This is a general cleanup effect for the component's lifecycle.
        return () => {
            navigator.mediaDevices.removeEventListener('devicechange', populateDeviceList);
            // Clean up any ongoing recording processes.
            if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
            if (mediaRecorderRef.current?.stream) {
                mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
            }
            if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
            if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
                audioContextRef.current.close();
            }
        };
    }, []);

    const formatTime = (seconds: number) => {
        const minutes = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const drawVisualizer = () => {
        if (!analyserRef.current || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const canvasCtx = canvas.getContext('2d');
        if (!canvasCtx) return;

        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const draw = () => {
            animationFrameRef.current = requestAnimationFrame(draw);
            analyserRef.current?.getByteFrequencyData(dataArray);

            canvasCtx.fillStyle = 'rgb(31 41 55 / 0.5)'; // bg-gray-800/50
            canvasCtx.fillRect(0, 0, canvas.width, canvas.height);

            const barWidth = (canvas.width / bufferLength) * 2.5;
            let barHeight;
            let x = 0;

            for (let i = 0; i < bufferLength; i++) {
                barHeight = dataArray[i] / 2.5;
                
                const barColor = `rgba(59, 130, 246, ${barHeight / 100})`; // blue-600 with opacity based on height
                canvasCtx.fillStyle = barColor;
                canvasCtx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);

                x += barWidth + 1;
            }
        };

        draw();
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
        }
        if (timerIntervalRef.current) {
            clearInterval(timerIntervalRef.current);
        }
        
        // Clean up visualizer
        if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
             sourceRef.current?.disconnect();
             audioContextRef.current.close();
        }
        if(canvasRef.current){
             const context = canvasRef.current.getContext('2d');
             context?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }

        setIsRecording(false);
    };

    const startRecording = async () => {
        try {
            // Request a higher sample rate for better audio quality if the device supports it.
            const constraints: MediaStreamConstraints = {
                audio: selectedDeviceId 
                    ? { deviceId: { exact: selectedDeviceId }, sampleRate: 48000 } 
                    : { sampleRate: 48000 },
            };
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            
            // After getting permission, populate list again to get device labels if they were missing.
            await populateDeviceList();
            
            // Find the best supported recording settings for higher quality.
            // Prioritize Opus codec in a WebM container with a high bitrate.
            const preferredConfigs = [
                { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 128000 },
                { mimeType: 'audio/webm', audioBitsPerSecond: 128000 },
                // Fallback for browsers that don't support setting bitrate
                { mimeType: 'audio/webm;codecs=opus' },
                { mimeType: 'audio/webm' },
            ];

            let recorderOptions: MediaRecorderOptions = { mimeType: 'audio/webm' }; // Default fallback

            for (const config of preferredConfigs) {
                if (MediaRecorder.isTypeSupported(config.mimeType)) {
                    recorderOptions = config;
                    break;
                }
            }

            const mediaRecorder = new MediaRecorder(stream, recorderOptions);
            mediaRecorderRef.current = mediaRecorder;
            
            // Setup visualizer
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
            analyserRef.current = audioContextRef.current.createAnalyser();
            analyserRef.current.fftSize = 256;
            sourceRef.current = audioContextRef.current.createMediaStreamSource(stream);
            sourceRef.current.connect(analyserRef.current);
            drawVisualizer();


            const audioChunks: Blob[] = [];
            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunks.push(event.data);
                }
            };

            mediaRecorder.onstop = () => {
                const mimeType = recorderOptions.mimeType || 'audio/webm';
                const audioBlob = new Blob(audioChunks, { type: mimeType });
                 // Keep .webm extension as it's the primary target container.
                const audioFile = new File([audioBlob], `recording_${new Date().toISOString()}.webm`, { type: mimeType });
                onRecordingComplete(audioFile);
                
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            setIsRecording(true);
            setRecordingTime(0);
            timerIntervalRef.current = setInterval(() => {
                setRecordingTime(prevTime => prevTime + 1);
            }, 1000);

        } catch (err) {
            console.error("Error accessing microphone:", err);
            // In a real app, you might want to show an error state to the user.
        }
    };

    const handleToggleRecording = () => {
        if (disabled) return;
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    };
    
    return (
        <div className={`w-full max-w-2xl mx-auto border-2 border-dashed rounded-xl p-8 text-center transition-all duration-300 bg-gray-800/50 ${!disabled ? 'hover:bg-gray-800/80' : ''} ${isRecording ? 'border-red-500' : 'border-gray-600'}`}>
            <div className="flex flex-col items-center justify-center space-y-4">
                {!isRecording ? (
                    <>
                        <MicrophoneIcon />
                        <p className="text-lg font-semibold text-gray-200">
                            Record Audio Directly
                        </p>
                        <p className="text-sm text-gray-400">Click the button below to start recording from your microphone.</p>

                        {/* Microphone Selector */}
                        {audioDevices.length > 1 && (
                            <div className="w-full max-w-sm mx-auto pt-2">
                                <label htmlFor="mic-select" className="block text-sm font-medium text-gray-300 mb-1 text-left">
                                    Microphone
                                </label>
                                <select
                                    id="mic-select"
                                    value={selectedDeviceId}
                                    onChange={(e) => setSelectedDeviceId(e.target.value)}
                                    disabled={disabled}
                                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    {audioDevices.map((device, index) => (
                                        <option key={device.deviceId} value={device.deviceId}>
                                            {device.label || `Microphone ${index + 1}`}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <div className="flex items-center space-x-3 mb-2">
                           <span className="relative flex h-3 w-3">
                               <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                               <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                           </span>
                           <p className="text-lg font-semibold text-red-400 font-mono tracking-wider">{formatTime(recordingTime)}</p>
                        </div>
                        <canvas ref={canvasRef} width="300" height="60" className="rounded-md"></canvas>
                        <p className="text-sm text-gray-400 pt-2">Click the button below to stop and process the recording.</p>
                    </>
                )}
                 <button 
                    onClick={handleToggleRecording} 
                    disabled={disabled}
                    className={`mt-4 px-8 py-3 text-white font-semibold rounded-lg transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-opacity-50 ${isRecording ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500' : 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                    {isRecording ? 'Stop Recording' : 'Start Recording'}
                </button>
            </div>
        </div>
    );
};