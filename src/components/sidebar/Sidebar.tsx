import { useState, useEffect, type ElementType } from "react";
import { Files, Settings, User } from "lucide-react";
// import SettingsPanel from "./sidebarelements/SettingsPanel";
import HomePanel from "./sidebarelements/HomePanel";
import FilesPanel from "./sidebarelements/FilesPanel";
import "./Sidebar.css";

const iconDefinitions = [
  { name: "Files", Icon: Files },
  // { name: "Settings", Icon: Settings },
  // { name: "Profile", Icon: User },
] as const;

const panels: ElementType[] = [FilesPanel, HomePanel];

interface SidebarProps {
  onPanelOpenChange?: (isOpen: boolean) => void;
}

export default function Sidebar({ onPanelOpenChange }: SidebarProps) {
  const [active, setActive] = useState<number | null>(null);
  const ActivePanel = active !== null ? panels[active] : null;

  // Notify parent when panel open state changes
  useEffect(() => {
    onPanelOpenChange?.(ActivePanel !== null);
  }, [ActivePanel, onPanelOpenChange]);

  return (
    <aside className={`sidebar-shell ${ActivePanel ? 'sidebar-shell--open' : ''}`} aria-label="Workspace navigation">
      <div className="sidebar-rail">
        {/* Logo as the top rail item */}
        <div className="sidebar-rail-item sidebar-logo-item">
          <img src="/log11.png" alt="App Logo" className="sidebar-logo" />
        </div>
        {iconDefinitions.map(({ name, Icon }, idx) => {
          const isActive = active === idx;
          const buttonClass = isActive
            ? "sidebar-rail-button sidebar-rail-button--active"
            : "sidebar-rail-button";

          return (
            <div className="sidebar-rail-item" key={name}>
              <button
                type="button"
                className={buttonClass}
                onClick={() => setActive(isActive ? null : idx)}
                aria-pressed={isActive}
                aria-label={name}
              >
                <Icon className="sidebar-rail-icon" size={20} />
              </button>
              <span className="sidebar-tooltip">{name}</span>
            </div>
          );
        })}
      </div>
      <div
        className={ActivePanel ? "sidebar-panel" : "sidebar-panel sidebar-panel--hidden"}
        aria-hidden={!ActivePanel}
      >
        {ActivePanel ? <ActivePanel /> : null}
      </div>
    </aside>
  );
}
