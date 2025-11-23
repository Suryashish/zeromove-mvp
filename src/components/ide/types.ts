export interface FileData {
  name: string;
  content: string;
  path: string; // Full path including folder hierarchy, e.g., "project1/src/main.move"
}

export interface FolderNode {
  name: string;
  path: string; // Full path of the folder, e.g., "project1/src"
  type: "folder";
  children: (FolderNode | FileNode)[];
  isExpanded?: boolean;
}

export interface FileNode {
  name: string;
  path: string; // Full path of the file
  type: "file";
  content: string;
}

export type FileSystemNode = FolderNode | FileNode;

export interface Project {
  name: string;
  rootFolder: FolderNode;
}
