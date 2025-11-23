import React from "react";
import type { FileData } from "./types";

export type MoveFileTabsProps = {
  files: FileData[];
  activeIndex: number;
  onSelect: (index: number) => void;
  onDelete: (index: number, event: React.MouseEvent<HTMLButtonElement>) => void;
};

export default function MoveFileTabs({
  files,
  activeIndex,
  onSelect,
  onDelete,
}: MoveFileTabsProps) {
  // Helper to get the display name (with folder context if needed)
  const getDisplayName = (file: FileData) => {
    // Check if there are other files with the same name
    const sameNameFiles = files.filter((f) => f.name === file.name);
    
    if (sameNameFiles.length > 1) {
      // Show the full path if there are duplicates
      return file.path;
    }
    
    // Otherwise just show the file name
    return file.name;
  };

  return (
    <div className="ide-tabs">
      {files.length === 0 && (
        <div className="ide-tab-empty-message">
          <span>No files open</span>
        </div>
      )}
      {files.map((file, index) => {
        const isActive = activeIndex === index;
        const displayName = getDisplayName(file);
        
        return (
          <div
            key={file.path + index}
            className={`ide-tab ${isActive ? "active" : ""}`}
            onClick={() => onSelect(index)}
            title={file.path} // Show full path on hover
          >
            <span className="tab-icon">📄</span>
            <span className="tab-name">{displayName}</span>
            <button
              className="tab-delete"
              onClick={(event) => onDelete(index, event)}
              title="Close file"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
