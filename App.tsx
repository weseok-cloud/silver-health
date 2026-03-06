
import React, { useState, useEffect, useCallback } from 'react';
import JSZip from 'jszip';
import { Layout } from './components/Layout';
import { Loading } from './components/Loading';
import { Topic, ScriptResult, AppStep } from './types';
import { generateHealthTopics, generateScriptWithSearch, generateImageForScene } from './services/geminiService';

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>(AppStep.INITIAL);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [scriptResult, setScriptResult] = useState<ScriptResult | null>(null);
  const [isGeneratingImages, setIsGeneratingImages] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const fetchTopics = async () => {
    setStep(AppStep.TOPIC_GENERATION);
    try {
      const data = await generateHealthTopics();
      setTopics(data);
      setStep(AppStep.TOPIC_SELECTION);
    } catch (error) {
      console.error(error);
      alert("주제 생성 중 오류가 발생했습니다.");
      setStep(AppStep.INITIAL);
    }
  };

  const handleTopicSelect = async (topic: Topic) => {
    setSelectedTopic(topic);
    setStep(AppStep.SCRIPT_GENERATION);
    try {
      const script = await generateScriptWithSearch(topic.title);
      setScriptResult(script);
      setStep(AppStep.FINAL_RESULT);
      
      setIsGeneratingImages(true);
      const updatedScenes = [...script.scenes];
      for (let i = 0; i < updatedScenes.length; i++) {
        try {
          const imageUrl = await generateImageForScene(updatedScenes[i].imagePrompt);
          updatedScenes[i].imageUrl = imageUrl;
          setScriptResult(prev => prev ? { ...prev, scenes: [...updatedScenes] } : null);
        } catch (imgError) {
          console.error("Image generation failed for scene", i, imgError);
          updatedScenes[i].imageUrl = "https://picsum.photos/1600/900";
        }
      }
      setIsGeneratingImages(false);
    } catch (error) {
      console.error(error);
      alert("스크립트 생성 중 오류가 발생했습니다.");
      setStep(AppStep.TOPIC_SELECTION);
    }
  };

  const dataURLtoBlob = (dataurl: string) => {
    const arr = dataurl.split(',');
    const mimeMatch = arr[0].match(/:(.*?);/);
    if (!mimeMatch) return null;
    const mime = mimeMatch[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  };

  const handleDownload = async () => {
    if (!scriptResult) return;
    setIsDownloading(true);

    try {
      const zip = new JSZip();
      
      // 1. Prepare Script Text
      let textContent = `[시니어 채널 콘텐츠 제작 리포트]\n`;
      textContent += `주제: ${scriptResult.topic}\n\n`;
      textContent += `[전체 스크립트]\n${scriptResult.fullScript}\n\n`;
      textContent += `[장면별 상세 구성]\n`;
      scriptResult.scenes.forEach((scene, index) => {
        textContent += `--- 장면 ${index + 1} ---\n`;
        textContent += `시간대: ${scene.timestamp}\n`;
        textContent += `제목: ${scene.title}\n`;
        textContent += `나레이션: ${scene.content}\n`;
        textContent += `이미지 프롬프트: ${scene.imagePrompt}\n\n`;
      });

      if (scriptResult.sources.length > 0) {
        textContent += `[참고 문헌 및 출처]\n`;
        scriptResult.sources.forEach(source => {
          textContent += `- ${source.title}: ${source.uri}\n`;
        });
      }
      
      zip.file("스크립트.txt", textContent);

      // 2. Add Images to Zip
      const imgFolder = zip.folder("이미지");
      if (imgFolder) {
        for (let i = 0; i < scriptResult.scenes.length; i++) {
          const scene = scriptResult.scenes[i];
          if (scene.imageUrl && scene.imageUrl.startsWith('data:')) {
            const blob = dataURLtoBlob(scene.imageUrl);
            if (blob) {
              imgFolder.file(`장면_${i + 1}.png`, blob);
            }
          }
        }
      }

      // 3. Generate Zip and Download
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${scriptResult.topic.replace(/\s+/g, '_')}_패키지.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("ZIP creation failed", error);
      alert("압축 파일 생성 중 오류가 발생했습니다.");
    } finally {
      setIsDownloading(false);
    }
  };

  const renderInitial = () => (
    <div className="text-center py-12 space-y-6">
      <div className="max-w-2xl mx-auto space-y-4">
        <h2 className="text-4xl font-extrabold text-slate-900 tracking-tight">시니어 라이프의 <span className="text-emerald-600">모든 정보</span>를 담아드립니다.</h2>
        <p className="text-lg text-slate-600">건강 정보는 물론, 최신 복지 혜택과 일상 팁까지! AI가 인터넷을 검색하여 유튜브 채널 성장을 위한 전문적인 콘텐츠를 제작해 드립니다.</p>
      </div>
      <button 
        onClick={fetchTopics}
        className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full font-bold text-lg shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1"
      >
        주제 생성 시작하기
      </button>
    </div>
  );

  const renderTopicSelection = () => (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="text-center">
        <h3 className="text-2xl font-bold text-slate-800">어떤 주제로 시작해볼까요?</h3>
        <p className="text-slate-500 mt-2">건강, 복지, 생활 팁 등 시니어 맞춤형 핵심 주제 10가지입니다.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {topics.map((topic) => (
          <div 
            key={topic.id}
            onClick={() => handleTopicSelect(topic)}
            className="group p-6 bg-white border border-slate-200 rounded-2xl hover:border-emerald-500 hover:shadow-md cursor-pointer transition-all"
          >
            <h4 className="text-xl font-bold text-slate-800 group-hover:text-emerald-600 mb-2">{topic.title}</h4>
            <p className="text-slate-600 text-sm line-clamp-2">{topic.description}</p>
          </div>
        ))}
      </div>
    </div>
  );

  const renderFinalResult = () => {
    if (!scriptResult) return null;
    return (
      <div className="space-y-12 animate-in fade-in duration-700 pb-20">
        <section className="bg-emerald-50 rounded-3xl p-8 border border-emerald-100 relative">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <span className="bg-emerald-600 text-white text-xs font-bold px-2 py-1 rounded uppercase">Selected Topic</span>
              <h2 className="text-2xl font-bold text-slate-900">{scriptResult.topic}</h2>
            </div>
            <button 
              onClick={handleDownload}
              disabled={isDownloading}
              className={`inline-flex items-center gap-2 px-4 py-2 bg-white border border-emerald-200 text-emerald-700 rounded-xl text-sm font-bold hover:bg-emerald-100 transition-colors shadow-sm ${isDownloading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isDownloading ? 'animate-bounce' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              {isDownloading ? '압축 중...' : '전체 패키지 다운로드 (.zip)'}
            </button>
          </div>
          <div className="bg-white/50 rounded-2xl p-6 border border-emerald-100 shadow-sm">
            <h3 className="text-sm font-bold text-emerald-800 uppercase tracking-wider mb-3">전체 스크립트</h3>
            <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{scriptResult.fullScript}</p>
          </div>
        </section>

        <section className="space-y-8">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <h3 className="text-2xl font-bold text-slate-800">장면별 상세 구성 및 이미지</h3>
            {isGeneratingImages && (
              <div className="flex items-center gap-2 text-xs bg-amber-50 text-amber-700 px-3 py-1.5 rounded-full border border-amber-100 animate-pulse font-medium">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                </span>
                이미지 생성 중...
              </div>
            )}
          </div>
          <div className="space-y-12">
            {scriptResult.scenes.map((scene, idx) => (
              <div key={idx} className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                <div className="aspect-video bg-slate-100 rounded-3xl overflow-hidden relative shadow-md group border border-slate-200">
                  {scene.imageUrl ? (
                    <img src={scene.imageUrl} alt={scene.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center space-y-2 text-slate-400 bg-slate-50">
                      <div className="w-8 h-8 border-2 border-slate-200 border-t-emerald-500 rounded-full animate-spin"></div>
                      <span className="text-xs font-medium">AI가 이미지를 그리고 있어요...</span>
                    </div>
                  )}
                  <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-md text-white px-3 py-1 rounded-full text-xs font-mono shadow-sm">
                    {scene.timestamp}
                  </div>
                </div>
                <div className="space-y-4 py-2">
                  <div className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-8 h-8 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center justify-center shadow-sm">
                      {idx + 1}
                    </span>
                    <div>
                      <h4 className="text-xl font-bold text-slate-900 mb-2">{scene.title}</h4>
                      <p className="text-slate-600 leading-relaxed text-lg">
                        {scene.content}
                      </p>
                    </div>
                  </div>
                  
                  <div className="mt-6 p-4 bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
                    <div className="flex items-center gap-2 mb-2">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Image Generation Prompt</span>
                    </div>
                    <p className="text-xs text-slate-500 italic leading-snug">{scene.imagePrompt}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {scriptResult.sources.length > 0 && (
          <section className="bg-slate-50 rounded-3xl p-8 border border-slate-200">
            <h4 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-6 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
              참고 자료 및 출처
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {scriptResult.sources.map((source, i) => (
                <a 
                  key={i} 
                  href={source.uri} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center justify-between group p-3 bg-white border border-slate-200 rounded-xl hover:border-emerald-500 transition-all hover:shadow-sm"
                >
                  <span className="text-xs font-medium text-slate-700 truncate mr-2 group-hover:text-emerald-700">{source.title}</span>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-slate-300 group-hover:text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              ))}
            </div>
          </section>
        )}

        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 z-20">
          <button 
            onClick={() => {
              setStep(AppStep.INITIAL);
              setScriptResult(null);
              setSelectedTopic(null);
            }}
            className="px-8 py-4 bg-slate-900 text-white rounded-full font-bold shadow-2xl hover:bg-slate-800 transition-all transform hover:scale-105 active:scale-95 flex items-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            처음으로 돌아가기
          </button>
        </div>
      </div>
    );
  };

  return (
    <Layout>
      {step === AppStep.INITIAL && renderInitial()}
      {step === AppStep.TOPIC_GENERATION && <Loading message="매력적인 시니어 라이프 주제 10가지를 선정하고 있습니다..." />}
      {step === AppStep.TOPIC_SELECTION && renderTopicSelection()}
      {step === AppStep.SCRIPT_GENERATION && <Loading message="인터넷에서 최신 정책과 정보를 검색하고 스크립트를 작성 중입니다..." />}
      {step === AppStep.FINAL_RESULT && renderFinalResult()}
    </Layout>
  );
};

export default App;
