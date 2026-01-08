
import React, { useState, useRef, useCallback } from 'react';
import { AppState, SoundscapeAnalysis } from './types';
import { analyzeContent, generateNarrativeAudio } from './geminiService';
import { decodeBase64, decodeAudioData } from './utils/audio';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [analysis, setAnalysis] = useState<SoundscapeAnalysis | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      setAnalysis(null);
      setAppState(AppState.IDLE);
    }
  };

  const captureFrame = (): Promise<string> => {
    return new Promise((resolve, reject) => {
      const video = videoRef.current;
      if (!video) return reject("No video element");

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject("Canvas error");

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg');
      resolve(dataUrl.split(',')[1]);
    });
  };

  const processContent = async () => {
    try {
      setAppState(AppState.ANALYZING);
      setError(null);
      
      const frameData = await captureFrame();
      const result = await analyzeContent(frameData);
      setAnalysis(result);

      setAppState(AppState.GENERATING_AUDIO);
      const audioBase64 = await generateNarrativeAudio(result.narrativeScript);
      
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }

      const decodedBytes = decodeBase64(audioBase64);
      const audioBuffer = await decodeAudioData(decodedBytes, audioContextRef.current);
      
      playAudio(audioBuffer);
      setAppState(AppState.PLAYING);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong.");
      setAppState(AppState.ERROR);
    }
  };

  const playAudio = (buffer: AudioBuffer) => {
    if (audioSourceRef.current) {
      audioSourceRef.current.stop();
    }
    
    const source = audioContextRef.current!.createBufferSource();
    source.buffer = buffer;
    source.connect(audioContextRef.current!.destination);
    source.start(0);
    audioSourceRef.current = source;
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
      <header className="mb-8 text-center max-w-2xl">
        <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-cyan-500 mb-2">
          Cinematic Soundscape AI
        </h1>
        <p className="text-slate-400">
          Ubah suasana video Anda dengan suara latar belakang dan narasi puitis yang dihasilkan oleh kecerdasan buatan.
        </p>
      </header>

      <main className="w-full max-w-4xl bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-800 flex flex-col md:flex-row">
        {/* Left Side: Preview */}
        <div className="flex-1 p-6 flex flex-col items-center justify-center bg-black/20">
          <div className="relative w-full aspect-[9/16] max-h-[600px] bg-slate-800 rounded-2xl overflow-hidden group shadow-inner">
            {previewUrl ? (
              <video 
                ref={videoRef}
                src={previewUrl} 
                className="w-full h-full object-contain"
                controls
                playsInline
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 p-8 text-center">
                <svg className="w-16 h-16 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <p>Belum ada video yang diunggah.</p>
                <label className="mt-4 px-6 py-2 bg-slate-700 text-white rounded-full cursor-pointer hover:bg-slate-600 transition-colors">
                  Pilih Video
                  <input type="file" className="hidden" accept="video/*" onChange={handleFileUpload} />
                </label>
              </div>
            )}
          </div>
          
          {previewUrl && (
            <button
              onClick={processContent}
              disabled={appState === AppState.ANALYZING || appState === AppState.GENERATING_AUDIO}
              className={`mt-6 px-10 py-4 rounded-2xl font-semibold text-lg transition-all transform active:scale-95 flex items-center gap-3 ${
                appState === AppState.ANALYZING || appState === AppState.GENERATING_AUDIO
                  ? 'bg-slate-700 cursor-not-allowed text-slate-400'
                  : 'bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-white shadow-lg shadow-emerald-500/20'
              }`}
            >
              {(appState === AppState.ANALYZING || appState === AppState.GENERATING_AUDIO) && (
                <div className="animate-spin h-5 w-5 border-2 border-white/20 border-t-white rounded-full"></div>
              )}
              {appState === AppState.IDLE && 'Buat Soundscape'}
              {appState === AppState.ANALYZING && 'Menganalisis Visual...'}
              {appState === AppState.GENERATING_AUDIO && 'Menghasilkan Suara...'}
              {appState === AppState.PLAYING && 'Putar Ulang Soundscape'}
              {appState === AppState.ERROR && 'Coba Lagi'}
            </button>
          )}
        </div>

        {/* Right Side: Info & Results */}
        <div className="w-full md:w-80 p-8 border-t md:border-t-0 md:border-l border-slate-800 bg-slate-900/50">
          <h2 className="text-xl font-bold text-white mb-6">Analisis Suara</h2>
          
          {!analysis && !error && (
            <div className="space-y-4">
              <div className="h-4 bg-slate-800 rounded w-3/4 animate-pulse"></div>
              <div className="h-4 bg-slate-800 rounded w-full animate-pulse"></div>
              <div className="h-4 bg-slate-800 rounded w-5/6 animate-pulse"></div>
              <p className="text-slate-500 text-sm mt-8 italic">
                Unggah video dan klik tombol untuk mendeteksi suasana yang tepat.
              </p>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-900/20 border border-red-500/50 rounded-xl text-red-400 text-sm">
              <p className="font-bold mb-1">Terjadi Kesalahan</p>
              {error}
            </div>
          )}

          {analysis && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
              <div>
                <label className="text-xs uppercase tracking-widest text-slate-500 font-bold block mb-2">Suasana (Mood)</label>
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: analysis.themeColor }}
                  ></div>
                  <span className="text-emerald-400 font-medium capitalize">{analysis.mood}</span>
                </div>
              </div>

              <div>
                <label className="text-xs uppercase tracking-widest text-slate-500 font-bold block mb-2">Efek Suara (Layers)</label>
                <div className="flex flex-wrap gap-2">
                  {analysis.suggestedSounds.map((sound, idx) => (
                    <span key={idx} className="px-3 py-1 bg-slate-800 text-slate-300 text-xs rounded-lg border border-slate-700">
                      {sound}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-slate-800/50 rounded-2xl border border-slate-700 italic text-slate-200 text-sm leading-relaxed relative">
                <svg className="absolute -top-3 -left-1 w-8 h-8 text-slate-700 opacity-50" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M14.017 21L14.017 18C14.017 16.8954 14.9124 16 16.017 16H19.017C19.5693 16 20.017 15.5523 20.017 15V9C20.017 8.44772 19.5693 8 19.017 8H16.017C14.9124 8 14.017 7.10457 14.017 6V3L21.017 3V15C21.017 18.3137 18.3307 21 15.017 21H14.017ZM3.017 21L3.017 18C3.017 16.8954 3.91243 16 5.017 16H8.017C8.56928 16 9.017 15.5523 9.017 15V9C9.017 8.44772 8.56928 8 8.017 8H5.017C3.91243 8 3.017 7.10457 3.017 6V3L10.017 3V15C10.017 18.3137 7.33071 21 4.017 21H3.017Z" />
                </svg>
                {analysis.narrativeScript}
              </div>

              {appState === AppState.PLAYING && (
                <div className="flex items-center gap-3 text-cyan-400 animate-pulse">
                  <div className="flex gap-1 h-4 items-end">
                    <div className="w-1 bg-cyan-400 h-full animate-[bounce_0.6s_infinite]"></div>
                    <div className="w-1 bg-cyan-400 h-2/3 animate-[bounce_0.8s_infinite]"></div>
                    <div className="w-1 bg-cyan-400 h-5/6 animate-[bounce_0.5s_infinite]"></div>
                  </div>
                  <span className="text-xs font-bold uppercase tracking-widest">Audio Playing</span>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="mt-12 text-slate-600 text-sm">
        Powered by Gemini 3 Flash & 2.5 Flash Native Audio
      </footer>
    </div>
  );
};

export default App;
