import React from "react";
import Link from "next/link";
import Image from "next/image";

interface DashboardHeaderProps {
  isCollapsed: boolean;
}

const DashboardHeader: React.FC<DashboardHeaderProps> = ({ isCollapsed }) => {
  return (
    <div className="px-6 pt-6 pb-2 relative">
      {!isCollapsed ? (
        <div className="flex items-center">
          <Link href="/" className="hover:opacity-80 transition-opacity">
            <div className="h-8 relative">
              <Image
                src="/images/ai-interview-copilot-logo.svg"
                alt="AI Interview Copilot"
                width={220}
                height={32}
                className="w-auto"
                style={{ height: "32px" }}
              />
            </div>
          </Link>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          <Link
            href="/"
            className="flex items-center justify-center hover:opacity-80 transition-opacity"
          >
            <div className="w-6 h-6 relative">
              <Image
                src="/images/ai-interview-copilot-icon-star.svg"
                alt="AI Interview Copilot"
                width={24}
                height={24}
                className="w-full h-full"
              />
            </div>
          </Link>
        </div>
      )}
    </div>
  );
};

export default DashboardHeader;
