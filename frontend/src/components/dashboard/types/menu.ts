export interface MenuItem {
  id: string;
  label: string;
  icon:
    | "interview"
    | "resume"
    | "password"
    | "email"
    | "logout"
    | "tools"
    | "user"
    | "history"
    | "briefcase"
    | "file";
  active?: boolean;
  hasIndicator?: boolean;
}

export interface MenuIconProps {
  icon: string;
  className?: string;
}

export interface NavigationProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  menuItems: MenuItem[];
}
