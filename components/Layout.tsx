
import React from 'react';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-emerald-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">H</div>
            <h1 className="text-xl font-bold text-slate-800">SilverHealth AI</h1>
          </div>
          <nav className="text-sm font-medium text-slate-500">
            노인 건강 채널 콘텐츠 제작 도우미
          </nav>
        </div>
      </header>
      <main className="flex-grow w-full max-w-5xl mx-auto px-4 py-8">
        {children}
      </main>
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-slate-400 text-sm">
        &copy; 2024 SilverHealth AI Content Creator. All rights reserved.
      </footer>
    </div>
  );
};
