import React, { useEffect, useState } from "react";
import type { FileData, FolderNode, FileNode, FileSystemNode } from "../../ide/types";
import { 
  ChevronRight, 
  ChevronDown, 
  Folder, 
  FolderOpen, 
  FileText,
  FilePlus,
  FolderPlus,
  Trash2,
  Download
} from "lucide-react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import CreateModal from "../../ide/CreateModal";
import { useWallet } from "@aptos-labs/wallet-adapter-react";

const STORAGE_KEY = "move-ide-file-system";
const OPEN_FILES_KEY = "move-ide-open-files";
const EXPANDED_FOLDERS_KEY = "move-ide-expanded-folders";

interface FilesPanelProps {
  onFileOpen?: (file: FileData) => void;
}

type ModalType = "project" | "folder" | "file" | null;

interface ModalState {
  type: ModalType;
  parentPath: string;
}

// Helper function to convert flat file list to folder structure
const convertLegacyFiles = (files: Array<{ name: string; content: string }>): FolderNode => {
  const root: FolderNode = {
    name: "workspace",
    path: "",
    type: "folder",
    children: [],
    isExpanded: true,
  };

  files.forEach((file) => {
    const fileNode: FileNode = {
      name: file.name,
      path: file.name,
      type: "file",
      content: file.content,
    };
    root.children.push(fileNode);
  });

  return root;
};

// Helper to find a node by path
const findNodeByPath = (node: FileSystemNode, path: string): FileSystemNode | null => {
  if (node.path === path) return node;
  
  if (node.type === "folder") {
    for (const child of node.children) {
      const found = findNodeByPath(child, path);
      if (found) return found;
    }
  }
  
  return null;
};

// Helper to collect all files from folder structure
const collectAllFiles = (node: FileSystemNode, files: FileData[] = []): FileData[] => {
  if (node.type === "file") {
    files.push({
      name: node.name,
      path: node.path,
      content: node.content,
    });
  } else {
    node.children.forEach((child) => collectAllFiles(child, files));
  }
  return files;
};

// Helper to delete a node by path
const deleteNodeByPath = (root: FolderNode, path: string): boolean => {
  for (let i = 0; i < root.children.length; i++) {
    const child = root.children[i];
    if (child.path === path) {
      root.children.splice(i, 1);
      return true;
    }
    if (child.type === "folder") {
      if (deleteNodeByPath(child, path)) return true;
    }
  }
  return false;
};

// Helper to add a file/folder to a specific path
const addNodeToPath = (root: FolderNode, parentPath: string, node: FileSystemNode): boolean => {
  if (root.path === parentPath) {
    root.children.push(node);
    return true;
  }
  
  for (const child of root.children) {
    if (child.type === "folder") {
      if (addNodeToPath(child, parentPath, node)) return true;
    }
  }
  
  return false;
};

// Helper: Recursively add files to the zip structure with folder placement
const addFilesToZip = (node: FileSystemNode, zip: any, basePath = "") => {
  if (node.type === "file") {
    const ext = node.name.split(".").pop()?.toLowerCase();
    // .move files go in ./source/, .toml at root
    let filePath;
    if (ext === "move") filePath = basePath + "source/" + node.name;
    else if (ext === "toml") filePath = basePath + node.name;
    else filePath = basePath + node.name;
    zip.file(filePath, node.content);
  } else if (node.type === "folder") {
    node.children.forEach(child => addFilesToZip(child, zip, basePath));
  }
};

const downloadFolderAsZip = (folder: FolderNode, defaultName = "project") => {
  const zip = new JSZip();
  // Separate .move and .toml files at top level (source placement for .move)
  folder.children.forEach(child => {
    addFilesToZip(child, zip, "");
  });
  zip.generateAsync({ type: "blob" }).then((content: Blob) => {
    saveAs(content, `${defaultName}.zip`);
  });
};

const FilesPanel: React.FC<FilesPanelProps> = ({ onFileOpen }) => {
  const [fileSystem, setFileSystem] = useState<FolderNode | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [modalState, setModalState] = useState<ModalState>({ type: null, parentPath: "" });

  const {account} = useWallet();
  const address = account?.address.toString() || "";
  // Load expanded folders from localStorage
  useEffect(() => {
    const savedExpanded = localStorage.getItem(EXPANDED_FOLDERS_KEY);
    if (savedExpanded) {
      try {
        const paths = JSON.parse(savedExpanded) as string[];
        setExpandedFolders(new Set(paths));
      } catch (error) {
        console.error("Failed to load expanded folders", error);
      }
    }
  }, []);

  // Save expanded folders to localStorage
  const saveExpandedFolders = (expanded: Set<string>) => {
    localStorage.setItem(EXPANDED_FOLDERS_KEY, JSON.stringify(Array.from(expanded)));
  };

  // Load file system from localStorage
  useEffect(() => {
    const loadFileSystem = () => {
      const savedFileSystem = localStorage.getItem(STORAGE_KEY);
      
      if (savedFileSystem) {
        try {
          const parsed = JSON.parse(savedFileSystem) as FolderNode;
          setFileSystem(parsed);
        } catch (error) {
          console.error("Failed to load file system from localStorage", error);
          // Try to migrate from old format
          const oldFiles = localStorage.getItem("move-ide-files");
          if (oldFiles) {
            try {
              const oldParsed = JSON.parse(oldFiles);
              const newFileSystem = convertLegacyFiles(oldParsed);
              setFileSystem(newFileSystem);
              localStorage.setItem(STORAGE_KEY, JSON.stringify(newFileSystem));
              // Initialize expanded folders with root
              const initialExpanded = new Set([""]);
              setExpandedFolders(initialExpanded);
              saveExpandedFolders(initialExpanded);
            } catch (e) {
              console.error("Failed to migrate old files", e);
              const defaultFS = createDefaultFileSystem();
              setFileSystem(defaultFS);
              const initialExpanded = new Set([""]);
              setExpandedFolders(initialExpanded);
              saveExpandedFolders(initialExpanded);
            }
          } else {
            const defaultFS = createDefaultFileSystem();
            setFileSystem(defaultFS);
            const initialExpanded = new Set([""]);
            setExpandedFolders(initialExpanded);
            saveExpandedFolders(initialExpanded);
          }
        }
      } else {
        // Check for legacy files
        const oldFiles = localStorage.getItem("move-ide-files");
        if (oldFiles) {
          try {
            const oldParsed = JSON.parse(oldFiles);
            const newFileSystem = convertLegacyFiles(oldParsed);
            setFileSystem(newFileSystem);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(newFileSystem));
            const initialExpanded = new Set([""]);
            setExpandedFolders(initialExpanded);
            saveExpandedFolders(initialExpanded);
          } catch (e) {
            console.error("Failed to migrate old files", e);
            const defaultFS = createDefaultFileSystem();
            setFileSystem(defaultFS);
            const initialExpanded = new Set([""]);
            setExpandedFolders(initialExpanded);
            saveExpandedFolders(initialExpanded);
          }
        } else {
          const defaultFS = createDefaultFileSystem();
          setFileSystem(defaultFS);
          const initialExpanded = new Set([""]);
          setExpandedFolders(initialExpanded);
          saveExpandedFolders(initialExpanded);
        }
      }
    };

    loadFileSystem();

    const handleStorageChange = () => {
      loadFileSystem();
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("files-updated", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("files-updated", handleStorageChange);
    };
  }, []);

  const createDefaultFileSystem = (): FolderNode => {
    return {
      name: "workspace",
      path: "",
      type: "folder",
      children: [],
      isExpanded: true,
    };
  };

  const saveFileSystem = (fs: FolderNode) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fs));
    window.dispatchEvent(new Event("files-updated"));
  };

  const handleFileClick = (fileNode: FileNode) => {
    const file: FileData = {
      name: fileNode.name,
      path: fileNode.path,
      content: fileNode.content,
    };

    // Add file to open files if not already open
    const openFilesStr = localStorage.getItem(OPEN_FILES_KEY);
    let openFiles: string[] = [];
    
    if (openFilesStr) {
      try {
        openFiles = JSON.parse(openFilesStr);
      } catch (error) {
        console.error("Failed to parse open files", error);
      }
    }

    if (!openFiles.includes(file.path)) {
      openFiles.push(file.path);
      localStorage.setItem(OPEN_FILES_KEY, JSON.stringify(openFiles));
    }

    if (onFileOpen) {
      onFileOpen(file);
    }

    window.dispatchEvent(
      new CustomEvent("open-file", {
        detail: { file },
      })
    );
  };

  const toggleFolder = (folderPath: string) => {
    if (!fileSystem) return;

    setExpandedFolders((prev) => {
      const newExpanded = new Set(prev);
      if (newExpanded.has(folderPath)) {
        newExpanded.delete(folderPath);
      } else {
        newExpanded.add(folderPath);
      }
      saveExpandedFolders(newExpanded);
      return newExpanded;
    });
  };

  const handleCreateProject = () => {
    setModalState({ type: "project", parentPath: "" });
  };

  const createProject = (projectName: string) => {
    if (!fileSystem) return;

    const trimmedName = projectName.trim();
    
    // Check if project exists
    if (fileSystem.children.some((child) => child.name === trimmedName)) {
      alert(`Project "${trimmedName}" already exists!`);
      return;
    }

    const newProject: FolderNode = {
      name: trimmedName,
      path: trimmedName,
      type: "folder",
      children: [
        {
          name: "Move.toml",
          path: `${trimmedName}/Move.toml`,
          type: "file",
          content: `[package]
name = "${trimmedName}"
version = "1.0.0"

[addresses]
${trimmedName}_address = "${address}"

[dependencies.AptosFramework]
git = "https://github.com/aptos-labs/aptos-core.git"
rev = "mainnet"
subdir = "aptos-move/framework/aptos-framework"
`,
        },
        {
          name: "main.move",
          path: `${trimmedName}/main.move`,
          type: "file",
          content: `// ${trimmedName}/main.move\n\nmodule ${trimmedName}_address::${trimmedName} {\n    // Your code here\n}\n`,
        },
      ],
      isExpanded: true,
    };

    const updated = { ...fileSystem, children: [...fileSystem.children, newProject] };
    setFileSystem(updated);
    saveFileSystem(updated);
    
    // Add project path to expanded folders
    setExpandedFolders((prev) => {
      const newExpanded = new Set(prev);
      newExpanded.add(trimmedName);
      saveExpandedFolders(newExpanded);
      return newExpanded;
    });
  };

  const handleCreateFolder = (parentPath: string) => {
    setModalState({ type: "folder", parentPath });
  };

  const createFolder = (folderName: string, parentPath: string) => {
    if (!fileSystem) return;

    const trimmedName = folderName.trim();
    const newPath = parentPath ? `${parentPath}/${trimmedName}` : trimmedName;

    const newFolder: FolderNode = {
      name: trimmedName,
      path: newPath,
      type: "folder",
      children: [
        {
          name: "Move.toml",
          path: `${newPath}/Move.toml`,
          type: "file",
          content: `[package]
name = "${trimmedName}"
version = "1.0.0"

[addresses]
${trimmedName}_address = "${address}"

[dependencies.AptosFramework]
git = "https://github.com/aptos-labs/aptos-core.git"
rev = "mainnet"
subdir = "aptos-move/framework/aptos-framework"
`,
        },
      ],
      isExpanded: true,
    };

    const updated = { ...fileSystem };
    if (addNodeToPath(updated, parentPath, newFolder)) {
      setFileSystem(updated);
      saveFileSystem(updated);
      
      // Add folder path to expanded folders
      setExpandedFolders((prev) => {
        const newExpanded = new Set(prev);
        newExpanded.add(newPath);
        saveExpandedFolders(newExpanded);
        return newExpanded;
      });
    }
  };

  const handleCreateFile = (parentPath: string) => {
    setModalState({ type: "file", parentPath });
  };

  const createFile = (fileName: string, parentPath: string) => {
    if (!fileSystem) return;

    const trimmedName = fileName.trim();
    
    // Validate file extension
    const validExtensions = ['.move', '.toml'];
    const hasValidExtension = validExtensions.some(ext => trimmedName.toLowerCase().endsWith(ext));
    
    if (!hasValidExtension) {
      alert(`Invalid file extension! Only .move and .toml files are allowed.\nExamples: contract.move, Move.toml`);
      return;
    }

    const newPath = parentPath ? `${parentPath}/${trimmedName}` : trimmedName;

    // Check if file already exists
    const allFiles = collectAllFiles(fileSystem);
    if (allFiles.some((f) => f.path === newPath)) {
      alert(`File "${newPath}" already exists!`);
      return;
    }

    // Generate appropriate content based on file type
    let fileContent = '';
    if (trimmedName.toLowerCase().endsWith('.move')) {
      fileContent = `// ${newPath}\n\nmodule ${trimmedName}_address::NewModule {\n    // Your code here\n}\n`;
    } else if (trimmedName.toLowerCase().endsWith('.toml')) {
      fileContent = `[package]
name = "MyProject"
version = "1.0.0"

[addresses]
${trimmedName}_address = "${address}"

[dependencies.AptosFramework]
git = "https://github.com/aptos-labs/aptos-core.git"
rev = "mainnet"
subdir = "aptos-move/framework/aptos-framework"
`;
    }

    const newFile: FileNode = {
      name: trimmedName,
      path: newPath,
      type: "file",
      content: fileContent,
    };

    const updated = { ...fileSystem };
    if (addNodeToPath(updated, parentPath, newFile)) {
      setFileSystem(updated);
      saveFileSystem(updated);

      // Automatically open the new file
      handleFileClick(newFile);
    }
  };

  const handleDelete = (path: string, isFolder: boolean, event: React.MouseEvent) => {
    event.stopPropagation();

    if (!fileSystem) return;

    const itemType = isFolder ? "folder" : "file";
    const confirmDelete = confirm(
      `Are you sure you want to permanently delete this ${itemType} "${path}"?${
        isFolder ? " This will delete all contents inside." : ""
      }`
    );
    
    if (!confirmDelete) return;

    const updated = { ...fileSystem };
    if (deleteNodeByPath(updated, path)) {
      setFileSystem(updated);
      saveFileSystem(updated);

      // If it's a file, remove from open files
      if (!isFolder) {
        const openFilesStr = localStorage.getItem(OPEN_FILES_KEY);
        if (openFilesStr) {
          try {
            const openFiles: string[] = JSON.parse(openFilesStr);
            const updatedOpenFiles = openFiles.filter((p) => p !== path);
            localStorage.setItem(OPEN_FILES_KEY, JSON.stringify(updatedOpenFiles));
          } catch (error) {
            console.error("Failed to update open files", error);
          }
        }

        window.dispatchEvent(
          new CustomEvent("delete-file", {
            detail: { filePath: path },
          })
        );
      } else {
        // If it's a folder, remove all files inside from open files
        const deletedFiles = collectAllFiles(findNodeByPath(fileSystem, path) as FileSystemNode);
        const openFilesStr = localStorage.getItem(OPEN_FILES_KEY);
        if (openFilesStr) {
          try {
            const openFiles: string[] = JSON.parse(openFilesStr);
            const deletedPaths = deletedFiles.map((f) => f.path);
            const updatedOpenFiles = openFiles.filter((p) => !deletedPaths.includes(p));
            localStorage.setItem(OPEN_FILES_KEY, JSON.stringify(updatedOpenFiles));
            
            deletedPaths.forEach((path) => {
              window.dispatchEvent(
                new CustomEvent("delete-file", {
                  detail: { filePath: path },
                })
              );
            });
          } catch (error) {
            console.error("Failed to update open files", error);
          }
        }
      }
    }
  };

  const renderNode = (node: FileSystemNode, depth: number = 0): React.ReactNode => {
    if (node.type === "file") {
      return (
        <div
          key={node.path}
          className="group relative flex items-center gap-2 py-1.5 px-2 rounded-sm hover:bg-white/6 cursor-pointer transition-colors"
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          onClick={() => handleFileClick(node)}
        >
          {/* Tree line */}
          {depth > 0 && (
            <div className="absolute left-0 top-0 bottom-0 w-px bg-white/8" style={{ left: `${(depth - 1) * 16 + 16}px` }} />
          )}
          
          <FileText size={14} className="text-white/60 shrink-0" />
          <span className="text-[13px] text-white/80 truncate">{node.name}</span>
          
          <button
            onClick={(e) => handleDelete(node.path, false, e)}
            className="ml-auto opacity-0 group-hover:opacity-100 p-1 hover:bg-white/10 rounded transition-all"
            title="Delete file"
          >
            <Trash2 size={12} className="text-white/50 hover:text-red-400" />
          </button>
        </div>
      );
    }

    const isExpanded = expandedFolders.has(node.path);

    return (
      <div key={node.path}>
        <div
          className="group relative flex items-center gap-2 py-1.5 px-2 rounded-sm hover:bg-white/6 cursor-pointer transition-colors"
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          onClick={() => toggleFolder(node.path)}
        >
          {/* Tree line */}
          {depth > 0 && (
            <div className="absolute left-0 top-0 bottom-0 w-px bg-white/8" style={{ left: `${(depth - 1) * 16 + 16}px` }} />
          )}
          
          <div className="shrink-0">
            {isExpanded ? (
              <ChevronDown size={14} className="text-white/60" />
            ) : (
              <ChevronRight size={14} className="text-white/60" />
            )}
          </div>
          
          <div className="shrink-0">
            {isExpanded ? (
              <FolderOpen size={14} className="text-white/60" />
            ) : (
              <Folder size={14} className="text-white/60" />
            )}
          </div>
          
          <span className="text-[13px] text-white/80 font-medium truncate">{node.name}</span>
          
          <div className="ml-auto opacity-0 group-hover:opacity-100 flex items-center gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleCreateFile(node.path);
              }}
              className="p-1 hover:bg-white/10 rounded transition-all"
              title="New file"
            >
              <FilePlus size={12} className="text-white/50 hover:text-white/80" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleCreateFolder(node.path);
              }}
              className="p-1 hover:bg-white/10 rounded transition-all"
              title="New folder"
            >
              <FolderPlus size={12} className="text-white/50 hover:text-white/80" />
            </button>
            <button
              onClick={(e) => handleDelete(node.path, true, e)}
              className="p-1 hover:bg-white/10 rounded transition-all"
              title="Delete folder"
            >
              <Trash2 size={12} className="text-white/50 hover:text-red-400" />
            </button>
          </div>
          {node.type === "folder" && (
            <button
              onClick={e => {
                e.stopPropagation();
                downloadFolderAsZip(node, node.name);
              }}
              className="ml-1 p-1 hover:bg-white/10 rounded transition-all"
              title="Download folder as zip"
            >
              <Download size={12} className="text-white/50 hover:text-white/80" />
            </button>
          )}
        </div>
        
        {isExpanded && node.children.length > 0 && (
          <div className="relative">
            {node.children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  if (!fileSystem) {
    return (
      <div className="p-4">
        <p className="text-white/60 text-sm">Loading...</p>
      </div>
    );
  }

  const hasContent = fileSystem.children.length > 0;

  // Helper function to get modal configuration
  const getModalConfig = () => {
    switch (modalState.type) {
      case "project":
        return {
          title: "Create New Project",
          placeholder: "Enter project name...",
          description: "Create a new Move project with a default structure.",
          submitText: "Create Project",
          validateInput: (value: string) => {
            if (fileSystem.children.some((child) => child.name === value)) {
              return `Project "${value}" already exists!`;
            }
            return null;
          },
        };
      case "folder":
        return {
          title: "Create New Folder",
          placeholder: "Enter folder name...",
          description: "Create a new folder with a Move.toml file.",
          submitText: "Create Folder",
        };
      case "file":
        return {
          title: "Create New File",
          placeholder: "e.g., contract.move or Move.toml",
          description: "Supported file types: .move, .toml",
          submitText: "Create File",
          validateInput: (value: string) => {
            const validExtensions = ['.move', '.toml'];
            const hasValidExtension = validExtensions.some(ext => 
              value.toLowerCase().endsWith(ext)
            );
            
            if (!hasValidExtension) {
              return "Invalid file extension! Only .move and .toml files are allowed.";
            }

            const newPath = modalState.parentPath 
              ? `${modalState.parentPath}/${value}` 
              : value;
            
            const allFiles = collectAllFiles(fileSystem);
            if (allFiles.some((f) => f.path === newPath)) {
              return `File "${newPath}" already exists!`;
            }

            return null;
          },
        };
      default:
        return null;
    }
  };

  const handleModalSubmit = (value: string) => {
    switch (modalState.type) {
      case "project":
        createProject(value);
        break;
      case "folder":
        createFolder(value, modalState.parentPath);
        break;
      case "file":
        createFile(value, modalState.parentPath);
        break;
    }
  };

  const modalConfig = getModalConfig();

  return (
    <div className="h-full flex flex-col bg-[#0a0a0a]">
      <div className="flex items-center justify-between px-3 py-3 border-b border-white/8">
        <h2 className="text-sm font-semibold text-white/90 tracking-wide uppercase">Explorer</h2>
        <div className="flex items-center gap-1">
          <button
            onClick={() => handleCreateFile("")}
            className="p-1.5 hover:bg-white/10 rounded transition-colors"
            title="New file"
          >
            <FilePlus size={14} className="text-white/60 hover:text-white/90" />
          </button>
          <button
            onClick={handleCreateProject}
            className="p-1.5 hover:bg-white/10 rounded transition-colors"
            title="New project"
          >
            <FolderPlus size={14} className="text-white/60 hover:text-white/90" />
          </button>
          <button
            onClick={() => {
              if (fileSystem) downloadFolderAsZip(fileSystem, "workspace");
            }}
            className="p-1.5 hover:bg-white/10 rounded transition-colors"
            title="Download all as ZIP"
          >
            <Download size={14} className="text-white/60 hover:text-white/90" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden px-1 py-2">
        {!hasContent ? (
          <div className="flex flex-col items-center justify-center h-32 text-center px-4">
            <FolderPlus size={32} className="text-white/20 mb-2" />
            <p className="text-xs text-white/40">No projects yet</p>
            <button
              onClick={handleCreateProject}
              className="mt-3 px-3 py-1.5 text-xs bg-white/8 hover:bg-white/12 text-white/70 rounded transition-colors"
            >
              Create Project
            </button>
          </div>
        ) : (
          <div className="space-y-0.5">
            {fileSystem.children.map((node) => renderNode(node, 0))}
          </div>
        )}
      </div>

      {/* Create Modal */}
      {modalConfig && (
        <CreateModal
          isOpen={modalState.type !== null}
          onClose={() => setModalState({ type: null, parentPath: "" })}
          onSubmit={handleModalSubmit}
          title={modalConfig.title}
          placeholder={modalConfig.placeholder}
          description={modalConfig.description}
          submitText={modalConfig.submitText}
          validateInput={modalConfig.validateInput}
        />
      )}
    </div>
  );
};

export default FilesPanel;
