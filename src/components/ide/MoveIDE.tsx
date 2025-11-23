import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { Aptos, AptosConfig, Network } from "@aptos-labs/ts-sdk";
import axios from "axios";
import { Buffer } from "buffer";
import MoveEditorPane from "./MoveEditorPane";
import MoveFileTabs from "./MoveFileTabs";
import MoveActionBar from "./MoveActionBar";
import CreateModal from "./CreateModal";
import type { FileData, FolderNode, FileNode, FileSystemNode } from "./types";
import "./MoveIDE.css";

const API_BASE = import.meta.env.VITE_API_BASE;

const DEFAULT_CONTENT = `// Welcome to MOVE IDE
// Example: A simple token module

module my_address::SimpleToken {
    use std::string::{Self, String};
    use std::signer;
    
    /// Error codes
    const ENOT_AUTHORIZED: u64 = 1;
    const EINSUFFICIENT_BALANCE: u64 = 2;
    
    /// Token balance resource
    struct Balance has key {
        value: u64,
    }
    
    /// Initialize token balance for an account
    public entry fun initialize(account: &signer) {
        let balance = Balance { value: 0 };
        move_to(account, balance);
    }
    
    /// Mint tokens to an account
    public entry fun mint(
        account: &signer,
        amount: u64
    ) acquires Balance {
        let addr = signer::address_of(account);
        let balance = borrow_global_mut<Balance>(addr);
        balance.value = balance.value + amount;
    }
    
    /// Get balance of an account
    #[view]
    public fun get_balance(addr: address): u64 acquires Balance {
        if (!exists<Balance>(addr)) {
            return 0
        };
        borrow_global<Balance>(addr).value
    }
}`;

const STORAGE_KEY = "move-ide-file-system";
const OPEN_FILES_KEY = "move-ide-open-files";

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

// Helper to find and update a file in the file system
const updateFileInFileSystem = (node: FileSystemNode, filePath: string, newContent: string): FileSystemNode => {
  if (node.type === "file") {
    if (node.path === filePath) {
      return { ...node, content: newContent };
    }
    return node;
  }

  return {
    ...node,
    children: node.children.map((child) => updateFileInFileSystem(child, filePath, newContent)),
  };
};

// Helper to find a file by path
const findFileByPath = (node: FileSystemNode, path: string): FileNode | null => {
  if (node.type === "file" && node.path === path) {
    return node;
  }

  if (node.type === "folder") {
    for (const child of node.children) {
      const found = findFileByPath(child, path);
      if (found) return found;
    }
  }

  return null;
};

export default function MoveIDE() {
  const [openFiles, setOpenFiles] = useState<FileData[]>([]);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const { account, signAndSubmitTransaction } = useWallet();
  const [, setTxHash] = useState("");
  const [, setFileName] = useState("project.move");
  const [, setLog] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [, setFile] = useState<Uint8Array | null>(null);
  const [functionName, setFunctionName] = useState("");
  const [moduleByte1, setModuleByte1] = useState<Uint8Array | null>(null);
  const [moduleByte2, setModuleByte2] = useState<Uint8Array | null>(null);

  const aptos = useMemo(() => {
    const config = new AptosConfig({ network: Network.TESTNET });
    return new Aptos(config);
  }, []);

  const address = account?.address.toString() || "";

  // Initialize file system in localStorage if not present
  useEffect(() => {
    const savedFileSystem = localStorage.getItem(STORAGE_KEY);
    if (!savedFileSystem) {
      const defaultFileSystem: FolderNode = {
        name: "workspace",
        path: "",
        type: "folder",
        children: [
          {
            name: "main.move",
            path: "main.move",
            type: "file",
            content: DEFAULT_CONTENT,
          },
        ],
        isExpanded: true,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultFileSystem));
    }
  }, []);

  // Load open files from localStorage
  useEffect(() => {
    const loadOpenFiles = () => {
      const fileSystemStr = localStorage.getItem(STORAGE_KEY);
      const openFilesStr = localStorage.getItem(OPEN_FILES_KEY);

      if (!fileSystemStr) {
        const defaultFileSystem: FolderNode = {
          name: "workspace",
          path: "",
          type: "folder",
          children: [
            {
              name: "main.move",
              path: "main.move",
              type: "file",
              content: DEFAULT_CONTENT,
            },
          ],
          isExpanded: true,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultFileSystem));
        setOpenFiles([{ name: "main.move", path: "main.move", content: DEFAULT_CONTENT }]);
        localStorage.setItem(OPEN_FILES_KEY, JSON.stringify(["main.move"]));
        return;
      }

      try {
        const fileSystem: FolderNode = JSON.parse(fileSystemStr);
        const allFiles = collectAllFiles(fileSystem);

        if (!openFilesStr || openFilesStr === "[]") {
          // If no open files, open the first file
          if (allFiles.length > 0) {
            setOpenFiles([allFiles[0]]);
            localStorage.setItem(OPEN_FILES_KEY, JSON.stringify([allFiles[0].path]));
          } else {
            setOpenFiles([]);
          }
          return;
        }

        const openFilePaths: string[] = JSON.parse(openFilesStr);
        const filesToOpen = openFilePaths
          .map((path) => allFiles.find((f) => f.path === path))
          .filter((f): f is FileData => f !== undefined);

        setOpenFiles(filesToOpen);
      } catch (error) {
        console.error("Failed to load open files", error);
        setOpenFiles([]);
      }
    };

    loadOpenFiles();
  }, []);

  // Listen for file open events from FilesPanel
  useEffect(() => {
    const handleOpenFile = (event: CustomEvent) => {
      const { file } = event.detail;

      setOpenFiles((prev) => {
        // Check if file is already open
        if (prev.some((f) => f.path === file.path)) {
          // Switch to that file
          const index = prev.findIndex((f) => f.path === file.path);
          setActiveFileIndex(index);
          return prev;
        }

        // Add file to open files
        const updated = [...prev, file];
        const openFilePaths = updated.map((f) => f.path);
        localStorage.setItem(OPEN_FILES_KEY, JSON.stringify(openFilePaths));
        setActiveFileIndex(updated.length - 1);
        return updated;
      });
    };

    const handleDeleteFile = (event: CustomEvent) => {
      const { filePath } = event.detail;

      setOpenFiles((prev) => {
        const filtered = prev.filter((f) => f.path !== filePath);
        const openFilePaths = filtered.map((f) => f.path);
        localStorage.setItem(OPEN_FILES_KEY, JSON.stringify(openFilePaths));

        // Adjust active index if needed
        if (activeFileIndex >= filtered.length && filtered.length > 0) {
          setActiveFileIndex(filtered.length - 1);
        } else if (filtered.length === 0) {
          setActiveFileIndex(0);
        }

        return filtered;
      });
    };

    const handleFilesUpdated = () => {
      // Reload open files to sync with localStorage
      const fileSystemStr = localStorage.getItem(STORAGE_KEY);
      const openFilesStr = localStorage.getItem(OPEN_FILES_KEY);

      if (fileSystemStr && openFilesStr) {
        try {
          const fileSystem: FolderNode = JSON.parse(fileSystemStr);
          const allFiles = collectAllFiles(fileSystem);

          setOpenFiles((prev) => {
            return prev.map((openFile) => {
              const updated = allFiles.find((f) => f.path === openFile.path);
              return updated || openFile;
            });
          });
        } catch (error) {
          console.error("Failed to update files", error);
        }
      }
    };

    window.addEventListener("open-file", handleOpenFile as EventListener);
    window.addEventListener("delete-file", handleDeleteFile as EventListener);
    window.addEventListener("files-updated", handleFilesUpdated);

    return () => {
      window.removeEventListener("open-file", handleOpenFile as EventListener);
      window.removeEventListener("delete-file", handleDeleteFile as EventListener);
      window.removeEventListener("files-updated", handleFilesUpdated);
    };
  }, [activeFileIndex]);

  // Update file system in localStorage when open files change
  useEffect(() => {
    if (openFiles.length === 0) return;

    const fileSystemStr = localStorage.getItem(STORAGE_KEY);
    if (!fileSystemStr) return;

    try {
      const fileSystem: FolderNode = JSON.parse(fileSystemStr);
      let updated = false;

      // Update files in the file system with changes from open files
      let updatedFileSystem = fileSystem;
      openFiles.forEach((openFile) => {
        const existingFile = findFileByPath(fileSystem, openFile.path);
        if (existingFile && existingFile.content !== openFile.content) {
          updatedFileSystem = updateFileInFileSystem(updatedFileSystem, openFile.path, openFile.content) as FolderNode;
          updated = true;
        }
      });

      if (updated) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedFileSystem));
        window.dispatchEvent(new Event("files-updated"));
      }
    } catch (error) {
      console.error("Failed to update localStorage", error);
    }
  }, [openFiles]);

  const handleFileContentChange = useCallback(
    (nextContent: string) => {
      setOpenFiles((prev) => {
        if (!prev[activeFileIndex]) {
          return prev;
        }
        const next = [...prev];
        next[activeFileIndex] = {
          ...next[activeFileIndex],
          content: nextContent,
        };
        return next;
      });
    },
    [activeFileIndex]
  );

  const handleCreateFile = useCallback(() => {
    setIsCreateModalOpen(true);
  }, []);

  const createNewFile = useCallback((fileName: string) => {
    const trimmedName = fileName.trim();

    // Check in file system
    const fileSystemStr = localStorage.getItem(STORAGE_KEY);
    if (fileSystemStr) {
      try {
        const fileSystem: FolderNode = JSON.parse(fileSystemStr);
        const allFiles = collectAllFiles(fileSystem);
        if (allFiles.some((file) => file.path === trimmedName)) {
          alert("A file with this name already exists!");
          return;
        }
      } catch (error) {
        console.error("Failed to check existing files", error);
      }
    }

    // Generate appropriate content based on file type
    let fileContent = '';
    if (trimmedName.toLowerCase().endsWith('.move')) {
      fileContent = `// ${trimmedName}\n\nmodule ${trimmedName}_address::NewModule {\n    // Your code here\n}\n`;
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

    const newFile: FileData = {
      name: trimmedName,
      path: trimmedName,
      content: fileContent,
    };

    // Add to file system
    const fileSystemStr2 = localStorage.getItem(STORAGE_KEY);
    if (fileSystemStr2) {
      try {
        const fileSystem: FolderNode = JSON.parse(fileSystemStr2);
        const newFileNode: FileNode = {
          name: trimmedName,
          path: trimmedName,
          type: "file",
          content: newFile.content,
        };
        fileSystem.children.push(newFileNode);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fileSystem));
      } catch (error) {
        console.error("Failed to add file to file system", error);
      }
    }

    // Add to open files
    setOpenFiles((prev) => {
      const updated = [...prev, newFile];
      const openFilePaths = updated.map((f) => f.path);
      localStorage.setItem(OPEN_FILES_KEY, JSON.stringify(openFilePaths));
      return updated;
    });

    setActiveFileIndex(openFiles.length);
    window.dispatchEvent(new Event("files-updated"));
  }, [openFiles.length]);

  const handleCloseFile = useCallback(
    (index: number, event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();

      if (openFiles.length === 1) {
        // Don't close the last file, just show a message
        alert("Cannot close the last open file!");
        return;
      }

      setOpenFiles((prev) => {
        const updated = prev.filter((_, fileIndex) => fileIndex !== index);
        const openFilePaths = updated.map((f) => f.path);
        localStorage.setItem(OPEN_FILES_KEY, JSON.stringify(openFilePaths));
        return updated;
      });

      if (activeFileIndex >= index && activeFileIndex > 0) {
        setActiveFileIndex((prevIndex) => prevIndex - 1);
      }
    },
    [openFiles, activeFileIndex]
  );

  const handleTabClick = useCallback((index: number) => {
    setActiveFileIndex(index);
  }, []);

  const extractModuleName = useCallback((code: string): string | null => {
    const match = code.match(/module\s+([a-zA-Z0-9_]+)::([a-zA-Z_][a-zA-Z0-9_]*)/);
    return match ? match[1] : null;
  }, []);

  // const extractMVFileName = useCallback((code: string): string | null => {
  //   const match = code.match(/module\s+([a-zA-Z0-9_]+)::([a-zA-Z_][a-zA-Z0-9_]*)/);
  //   return match ? match[2] : null;
  // }, []);

  // Helper to update Move.toml with current wallet address
  const updateMoveTomlWithAddress = useCallback((tomlContent: string, walletAddress: string, moduleName: string): string => {
    let updatedContent = tomlContent;

    // Replace the address placeholder with actual wallet address
    updatedContent = updatedContent.replace(/^(\w+)\s*=\s*"_"/gm, `$1 = "${walletAddress}"`);

    // Replace my_address with the actual module name if found
    updatedContent = updatedContent.replace(/^my_address\s*=\s*"[^"]*"/gm, `${moduleName} = "${walletAddress}"`);

    // If the module name doesn't exist in addresses section, add it
    if (!updatedContent.includes(`${moduleName} =`)) {
      const addressesMatch = updatedContent.match(/(\[addresses\][\s\S]*?)(\n\[|\n$|$)/);
      if (addressesMatch) {
        const beforeAddresses = updatedContent.substring(0, addressesMatch.index! + addressesMatch[1].length);
        const afterAddresses = updatedContent.substring(addressesMatch.index! + addressesMatch[1].length);
        updatedContent = beforeAddresses + `\n${moduleName} = "${walletAddress}"` + afterAddresses;
      } else {
        // If no [addresses] section exists, add one
        updatedContent += `\n\n[addresses]\n${moduleName} = "${walletAddress}"`;
      }
    }

    return updatedContent;
  }, []);

  const handleInit = useCallback(async () => {
    const moduleName = extractModuleName(openFiles[activeFileIndex]?.content || "");
    if (!address) {
      alert("Please enter the account address.");
      window.dispatchEvent(
        new CustomEvent("move-ide-log", {
          detail: { message: "Init aborted: missing account address", level: "error" },
        })
      );
      return false;
    }

    if (!moduleName) {
      alert("Could not find module name in your Move code.");
      return false;
    }

    // Find Move.toml file content
    let moveTomlContent = "";
    const tomlFile = openFiles.find(file => file.name.toLowerCase() === "move.toml");
    if (tomlFile) {
      moveTomlContent = tomlFile.content;
    } else {
      // Check in file system for Move.toml
      const fileSystemStr = localStorage.getItem(STORAGE_KEY);
      if (fileSystemStr) {
        try {
          const fileSystem: FolderNode = JSON.parse(fileSystemStr);
          const allFiles = collectAllFiles(fileSystem);
          const tomlFileInSystem = allFiles.find(file => file.name.toLowerCase() === "move.toml");
          if (tomlFileInSystem) {
            moveTomlContent = tomlFileInSystem.content;
          }
        } catch (error) {
          console.error("Failed to read file system for Move.toml", error);
        }
      }
    }

    // Update Move.toml with current wallet address and module name
    if (moveTomlContent && address && moduleName) {
      moveTomlContent = updateMoveTomlWithAddress(moveTomlContent, address, moduleName);
    }

    setLoading(true);
    setLog(`🚀 Initializing project: ${moduleName}...`);
    window.dispatchEvent(
      new CustomEvent("move-ide-log", {
        detail: { message: `🚀 Initializing project: ${moduleName}${moveTomlContent ? ' (with Move.toml)' : ''}...`, level: "info" },
      })
    );

    try {
      const response = await axios.post(`${API_BASE}/init`);

      console.log(response.data);

      window.dispatchEvent(
        new CustomEvent("move-ide-log", {
          detail: { message: `✅ Init successful: ${moduleName}`, level: "success" },
        })
      );

      return true;
    } catch (error: any) {
      const message = `❌ Init Error: ${error.response?.data?.error || error.message}`;
      setLog(message);
      window.dispatchEvent(
        new CustomEvent("move-ide-log", { detail: { message, level: "error" } })
      );
      console.error(error);
      return false;
    } finally {
      setLoading(false);
    }
  }, [address, activeFileIndex, extractModuleName, openFiles, updateMoveTomlWithAddress]);

  const handleCompile = useCallback(async () => {
    const activeFile = openFiles[activeFileIndex];
    if (!address || !activeFile?.content) {
      alert("Please enter both account address and Move code.");
      return;
    }

    const moduleName = extractModuleName(activeFile.content);
    if (!moduleName) {
      alert("Could not find module name in your Move code.");
      return;
    }

    // Find Move.toml file content
    let moveTomlContent = "";
    const tomlFile = openFiles.find(file => file.name.toLowerCase() === "move.toml");
    if (tomlFile) {
      moveTomlContent = tomlFile.content;
    } else {
      // Check in file system for Move.toml
      const fileSystemStr = localStorage.getItem(STORAGE_KEY);
      if (fileSystemStr) {
        try {
          const fileSystem: FolderNode = JSON.parse(fileSystemStr);
          const allFiles = collectAllFiles(fileSystem);
          const tomlFileInSystem = allFiles.find(file => file.name.toLowerCase() === "move.toml");
          if (tomlFileInSystem) {
            moveTomlContent = tomlFileInSystem.content;
          }
        } catch (error) {
          console.error("Failed to read file system for Move.toml", error);
        }
      }
    }

    // Update Move.toml with current wallet address and module name
    if (moveTomlContent && address && moduleName) {
      moveTomlContent = updateMoveTomlWithAddress(moveTomlContent, address, moduleName);
    }

    const dynamicFileName = `${moduleName.replace("_address", "")}`;
    setFileName(dynamicFileName);

    setLoading(true);
    setLog(`🛠 Compiling module: ${moduleName}...`);
    window.dispatchEvent(
      new CustomEvent("move-ide-log", {
        detail: { message: `🛠 Compiling module: ${moduleName}${moveTomlContent ? ' (with Move.toml)' : ''}...`, level: "info" },
      })
    );

    try {
      const res = await axios.post(`${API_BASE}/compile`);

      console.log("Compile response:", res.data);

      const sanitizeCompileOutput = (out: any) => {
        let payload = typeof out === "string" ? out : JSON.stringify(out);
        payload = payload.replace(/\{\s*"Result"[\s\S]*?\}\s*/g, "");
        payload = payload.replace(/Compiling, may take a little while to download git dependencies\.\.\./gi, "");
        payload = payload.replace(/\.{2,}\s*$/g, "").trim();
        return payload;
      };

      const cleaned = sanitizeCompileOutput(res.data.log);
      const messagePayload = cleaned ? `🛠 Compiling result: ${cleaned}` : "🛠 Compiling result";
      window.dispatchEvent(
        new CustomEvent("move-ide-log", {
          detail: { message: messagePayload, level: "success" },
        })
      );

      // Check if the response has the expected structure
      if (!res.data.outputFile || !res.data.outputFile.args || res.data.outputFile.args.length < 2) {
        console.error("Invalid response structure:", res.data);
        throw new Error("Invalid compilation response structure");
      }

      const resolvedFunction = res.data.outputFile.function_id;
      const resolvedModuleByte1 = res.data.outputFile.args[0].value;
      const resolvedModuleByte2 = res.data.outputFile.args[1].value;

      console.log("Extracted data:", {
        function: resolvedFunction,
        arg1Length: resolvedModuleByte1?.length,
        arg2Length: resolvedModuleByte2?.length
      });

      // The compiled module data is now in the args array
      // We'll use the first arg as the compiled module data
      const moduleData = resolvedModuleByte1;

      // Remove '0x' prefix if present and decode as hex
      const cleanHex = moduleData.startsWith('0x') ? moduleData.slice(2) : moduleData;
      let decodedBuffer: Buffer;

      try {
        decodedBuffer = Buffer.from(cleanHex, "hex");
      } catch (bufferError) {
        console.error("Failed to decode hex data:", bufferError);
        // Fallback: create empty buffer
        decodedBuffer = Buffer.alloc(0);
      }

      setFile(decodedBuffer);
      setFunctionName(resolvedFunction);
      setModuleByte1(resolvedModuleByte1);
      setModuleByte2(resolvedModuleByte2);

      setLog((prev) => (prev ?? "") + "\n✅ Compilation successful:\n" + JSON.stringify(res.data, null, 2));
      window.dispatchEvent(
        new CustomEvent("move-ide-log", {
          detail: { message: `✅ Compilation successful: ${moduleName}`, level: "success" },
        })
      );
    } catch (error: any) {
      const message = `❌ Compile Error: ${error.response?.data?.error || error.message}`;
      setLog(message);
      window.dispatchEvent(
        new CustomEvent("move-ide-log", { detail: { message, level: "error" } })
      );
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [address, activeFileIndex, extractModuleName, openFiles, updateMoveTomlWithAddress]);

  const handleInitAndCompile = useCallback(async () => {
    const success = await handleInit();
    console.log("init result:", success);
    if (!success) {
      return;
    }
    await handleCompile();
  }, [handleInit, handleCompile]);

  const canDeploy = Boolean(functionName && moduleByte1 && moduleByte2 && address);
  const activeFile = openFiles[activeFileIndex];
  const activeFileContent = activeFile?.content ?? "";
  const activeFileKey = activeFile ? `${activeFile.name}-${activeFileIndex}` : `empty-${activeFileIndex}`;
  const hasNoFiles = openFiles.length === 0;

  return (
    <div className="move-ide-container">
      <div className="ide-header">
        <div className="ide-title">
          <span className="ide-icon">⚡</span>
          <span>MOVE IDE</span>
        </div>
        <MoveFileTabs
          files={openFiles}
          activeIndex={activeFileIndex}
          onSelect={handleTabClick}
          onDelete={handleCloseFile}
        />
        <MoveActionBar
          onCompile={handleInitAndCompile}
          disabled={loading || hasNoFiles}
          deployDisabled={!canDeploy || hasNoFiles}
        />
      </div>

      {hasNoFiles ? (
        <div className="ide-empty-state">
          <div className="empty-state-content">
            <span className="empty-state-icon">📁</span>
            <h3>No Files Open</h3>
            <p>Create a new file to start coding</p>
            <button className="empty-state-button" onClick={handleCreateFile}>
              + Create New File
            </button>
          </div>
        </div>
      ) : (
        <MoveEditorPane
          doc={activeFileContent}
          fileKey={activeFileKey}
          onDocChange={handleFileContentChange}
        />
      )}

      <div className="ide-footer">
        <div className="footer-left">
          <span>Line 1, Col 1</span>
          <span className="footer-divider">|</span>
          <span>UTF-8</span>
          <span className="footer-divider">|</span>
          <span>MOVE</span>
        </div>
        <div className="footer-right">
          <span className="footer-icon">🔒</span>
          <span>Aptos Network</span>
        </div>
      </div>

      {/* Create File Modal */}
      <CreateModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={createNewFile}
        title="Create New File"
        placeholder="e.g., contract.move or Move.toml"
        description="Supported file types: .move, .toml"
        submitText="Create File"
        validateInput={(value: string) => {
          const validExtensions = ['.move', '.toml'];
          const hasValidExtension = validExtensions.some(ext =>
            value.toLowerCase().endsWith(ext)
          );

          if (!hasValidExtension) {
            return "Invalid file extension! Only .move and .toml files are allowed.";
          }

          const fileSystemStr = localStorage.getItem(STORAGE_KEY);
          if (fileSystemStr) {
            try {
              const fileSystem: FolderNode = JSON.parse(fileSystemStr);
              const allFiles = collectAllFiles(fileSystem);
              if (allFiles.some((file) => file.path === value)) {
                return `File "${value}" already exists!`;
              }
            } catch (error) {
              console.error("Failed to check existing files", error);
            }
          }

          return null;
        }}
      />
    </div>
  );
}