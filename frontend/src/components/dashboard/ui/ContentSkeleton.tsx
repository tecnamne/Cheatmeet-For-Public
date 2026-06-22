import React from "react";

interface ContentSkeletonProps {
  type: "interview" | "profile" | "resume" | "past-interviews" | "settings";
}

const ContentSkeleton: React.FC<ContentSkeletonProps> = ({ type }) => {
  switch (type) {
    case "interview":
      return (
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Скелет активных интервью */}
          <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
            <div className="h-6 bg-slate-700 rounded animate-pulse w-48 mb-4"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[...Array(2)].map((_, i) => (
                <div
                  key={i}
                  className="bg-slate-700/30 rounded-lg p-4 border border-cyan-500/10"
                >
                  <div className="h-5 bg-slate-700 rounded animate-pulse mb-2"></div>
                  <div className="h-3 bg-slate-700/50 rounded animate-pulse w-2/3 mb-2"></div>
                  <div className="h-3 bg-slate-700/50 rounded animate-pulse w-1/2"></div>
                  <div className="mt-3 h-8 bg-slate-700 rounded animate-pulse"></div>
                </div>
              ))}
            </div>
          </div>

          {/* Скелет быстрого старта */}
          <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
            <div className="h-6 bg-slate-700 rounded animate-pulse w-32 mb-4"></div>
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="flex items-center space-x-3 p-3 bg-slate-700/20 rounded-lg"
                >
                  <div className="w-6 h-6 bg-slate-700 rounded animate-pulse"></div>
                  <div className="flex-1">
                    <div className="h-4 bg-slate-700 rounded animate-pulse mb-1"></div>
                    <div className="h-3 bg-slate-700/50 rounded animate-pulse w-3/4"></div>
                  </div>
                  <div className="w-20 h-8 bg-slate-700 rounded animate-pulse"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    case "profile":
      return (
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Скелет основной информации */}
          <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
            <div className="h-6 bg-slate-700 rounded animate-pulse w-48 mb-4"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i}>
                    <div className="h-4 bg-slate-700/50 rounded animate-pulse w-20 mb-2"></div>
                    <div className="h-10 bg-slate-700/30 rounded animate-pulse"></div>
                  </div>
                ))}
              </div>
              <div className="space-y-4">
                <div className="h-4 bg-slate-700/50 rounded animate-pulse w-24 mb-2"></div>
                <div className="h-32 bg-slate-700/30 rounded animate-pulse"></div>
              </div>
            </div>
          </div>

          {/* Скелет резюме */}
          <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
            <div className="h-6 bg-slate-700 rounded animate-pulse w-32 mb-4"></div>
            <div className="flex items-center space-x-4 p-4 bg-slate-700/20 rounded-lg">
              <div className="w-12 h-12 bg-slate-700 rounded animate-pulse"></div>
              <div className="flex-1">
                <div className="h-4 bg-slate-700 rounded animate-pulse mb-1"></div>
                <div className="h-3 bg-slate-700/50 rounded animate-pulse w-2/3"></div>
              </div>
              <div className="w-24 h-8 bg-slate-700 rounded animate-pulse"></div>
            </div>
          </div>
        </div>
      );

    case "resume":
      return (
        <div className="max-w-4xl mx-auto">
          <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
            <div className="h-6 bg-slate-700 rounded animate-pulse w-48 mb-6"></div>
            <div className="space-y-4">
              <div className="h-32 bg-slate-700/20 border-2 border-dashed border-slate-600 rounded-lg flex items-center justify-center">
                <div className="text-center">
                  <div className="w-12 h-12 bg-slate-700 rounded animate-pulse mx-auto mb-2"></div>
                  <div className="h-4 bg-slate-700 rounded animate-pulse w-32"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      );

    case "past-interviews":
      return (
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
            <div className="h-6 bg-slate-700 rounded animate-pulse w-48 mb-4"></div>
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="flex items-center space-x-4 p-4 bg-slate-700/20 rounded-lg"
                >
                  <div className="w-10 h-10 bg-slate-700 rounded-full animate-pulse"></div>
                  <div className="flex-1">
                    <div className="h-4 bg-slate-700 rounded animate-pulse mb-1"></div>
                    <div className="h-3 bg-slate-700/50 rounded animate-pulse w-2/3"></div>
                  </div>
                  <div className="w-16 h-6 bg-slate-700 rounded animate-pulse"></div>
                  <div className="w-20 h-8 bg-slate-700 rounded animate-pulse"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    case "settings":
      return (
        <div className="max-w-4xl mx-auto space-y-6">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6"
            >
              <div className="h-5 bg-slate-700 rounded animate-pulse w-40 mb-4"></div>
              <div className="space-y-4">
                <div className="h-4 bg-slate-700/50 rounded animate-pulse w-24 mb-2"></div>
                <div className="h-10 bg-slate-700/30 rounded animate-pulse"></div>
              </div>
              <div className="mt-4 h-10 bg-slate-700 rounded animate-pulse w-32"></div>
            </div>
          ))}
        </div>
      );

    default:
      return (
        <div className="max-w-6xl mx-auto">
          <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
            <div className="h-6 bg-slate-700 rounded animate-pulse w-48 mb-4"></div>
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="h-4 bg-slate-700/50 rounded animate-pulse"
                ></div>
              ))}
            </div>
          </div>
        </div>
      );
  }
};

export default ContentSkeleton;
