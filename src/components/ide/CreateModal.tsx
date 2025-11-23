import React, { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";

interface CreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (value: string) => void;
  title: string;
  placeholder?: string;
  description?: string;
  defaultValue?: string;
  submitText?: string;
  validateInput?: (value: string) => string | null; // Returns error message or null if valid
}

const CreateModal: React.FC<CreateModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  title,
  placeholder = "Enter name...",
  description,
  defaultValue = "",
  submitText = "Create",
  validateInput,
}) => {
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setValue(defaultValue);
      setError(null);
      // Focus input after modal opens
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen, defaultValue]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const trimmedValue = value.trim();
    
    if (!trimmedValue) {
      setError("This field cannot be empty");
      return;
    }

    // Run custom validation if provided
    if (validateInput) {
      const validationError = validateInput(trimmedValue);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    onSubmit(trimmedValue);
    onClose();
  };

  const handleClose = () => {
    setValue("");
    setError(null);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      handleClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div 
        className="bg-[#1a1a1a] border border-white/10 rounded-lg shadow-2xl w-full max-w-md mx-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-lg font-semibold text-white/90">{title}</h2>
          <button
            onClick={handleClose}
            className="p-1 hover:bg-white/10 rounded transition-colors"
            type="button"
          >
            <X size={18} className="text-white/60 hover:text-white/90" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit}>
          <div className="px-5 py-4 space-y-4">
            {description && (
              <p className="text-sm text-white/60">{description}</p>
            )}

            <div>
              <input
                ref={inputRef}
                type="text"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setError(null);
                }}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className={`w-full px-3 py-2 bg-[#0a0a0a] border ${
                  error ? "border-red-500/50" : "border-white/10"
                } rounded text-white/90 text-sm placeholder:text-white/30 focus:outline-none focus:border-blue-500/50 transition-colors`}
              />
              {error && (
                <p className="mt-1.5 text-xs text-red-400">{error}</p>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 px-5 py-4 bg-[#0f0f0f] border-t border-white/10">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-sm text-white/70 hover:text-white/90 hover:bg-white/5 rounded transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors font-medium"
            >
              {submitText}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateModal;
