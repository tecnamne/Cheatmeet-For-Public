import React from "react";

interface SkeletonItemProps {
  width?: string;
  height?: string;
  className?: string;
}

const SkeletonItem: React.FC<SkeletonItemProps> = ({
  width = "w-full",
  height = "h-4",
  className = "",
}) => {
  return (
    <div
      className={`bg-slate-700 rounded animate-pulse ${width} ${height} ${className}`}
    />
  );
};

interface ProfileSkeletonProps {
  showAvatar?: boolean;
}

export const ProfileSkeleton: React.FC<ProfileSkeletonProps> = ({
  showAvatar = true,
}) => {
  return (
    <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
      <div className="flex items-center space-x-4 mb-6">
        {showAvatar && (
          <SkeletonItem width="w-16" height="h-16" className="rounded-full" />
        )}
        <div className="flex-1">
          <SkeletonItem height="h-6" className="mb-2" />
          <SkeletonItem width="w-2/3" height="h-4" />
        </div>
      </div>

      <div className="space-y-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="space-y-2">
            <SkeletonItem width="w-1/3" height="h-3" />
            <SkeletonItem height="h-10" />
          </div>
        ))}
      </div>

      <div className="mt-6 flex space-x-3">
        <SkeletonItem width="w-24" height="h-10" />
        <SkeletonItem width="w-20" height="h-10" />
      </div>
    </div>
  );
};

export const InterviewCardSkeleton: React.FC = () => {
  return (
    <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
      <div className="flex items-center space-x-3 mb-4">
        <SkeletonItem width="w-12" height="h-12" className="rounded-lg" />
        <div className="flex-1">
          <SkeletonItem height="h-5" className="mb-2" />
          <SkeletonItem width="w-2/3" height="h-3" />
        </div>
      </div>

      <div className="space-y-2 mb-4">
        <SkeletonItem height="h-3" />
        <SkeletonItem width="w-4/5" height="h-3" />
        <SkeletonItem width="w-3/4" height="h-3" />
      </div>

      <div className="flex justify-between items-center">
        <SkeletonItem width="w-20" height="h-6" />
        <SkeletonItem width="w-24" height="h-9" />
      </div>
    </div>
  );
};

export const TableRowSkeleton: React.FC = () => {
  return (
    <div className="flex items-center space-x-4 p-4 border-b border-slate-700/50">
      <SkeletonItem width="w-8" height="h-8" className="rounded-full" />
      <div className="flex-1">
        <SkeletonItem height="h-4" className="mb-1" />
        <SkeletonItem width="w-2/3" height="h-3" />
      </div>
      <SkeletonItem width="w-16" height="h-3" />
      <SkeletonItem width="w-20" height="h-8" />
    </div>
  );
};

interface ContentSkeletonProps {
  type?: "cards" | "table" | "profile" | "form";
  count?: number;
}

export const ContentSkeleton: React.FC<ContentSkeletonProps> = ({
  type = "cards",
  count = 6,
}) => {
  const renderSkeleton = () => {
    switch (type) {
      case "cards":
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(count)].map((_, i) => (
              <InterviewCardSkeleton key={i} />
            ))}
          </div>
        );

      case "table":
        return (
          <div className="bg-slate-800 border border-cyan-500/20 rounded-lg">
            <div className="p-6 border-b border-slate-700/50">
              <SkeletonItem width="w-48" height="h-6" />
            </div>
            <div>
              {[...Array(count)].map((_, i) => (
                <TableRowSkeleton key={i} />
              ))}
            </div>
          </div>
        );

      case "profile":
        return <ProfileSkeleton />;

      case "form":
        return (
          <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
            <SkeletonItem width="w-48" height="h-6" className="mb-6" />

            <div className="space-y-6">
              {[...Array(count || 4)].map((_, i) => (
                <div key={i} className="space-y-2">
                  <SkeletonItem width="w-1/4" height="h-4" />
                  <SkeletonItem height="h-12" />
                </div>
              ))}
            </div>

            <div className="mt-6 flex space-x-3">
              <SkeletonItem width="w-24" height="h-10" />
              <SkeletonItem width="w-20" height="h-10" />
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return <div className="space-y-6">{renderSkeleton()}</div>;
};

export default SkeletonItem;
