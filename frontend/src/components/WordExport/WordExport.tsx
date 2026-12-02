import { useEffect, useId, useRef, useState } from "react";
import { exportWord } from "../../api/exportWord";
import downloadIcon from "../../assets/icons/download.svg";
import "./WordExport.css";

type WordExportProps = {
  title: string;
  text: string;
  defaultFilename: string;
  buttonLabel?: string;
  disabled?: boolean;
  onSavingChange?: (saving: boolean) => void;
};

function WordExport({
  title,
  text,
  defaultFilename,
  buttonLabel = "Export Word",
  disabled = false,
  onSavingChange,
}: WordExportProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filename, setFilename] = useState(defaultFilename);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const panelId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isOpen]);

  function closePopover() {
    setIsOpen(false);
    setError("");
    buttonRef.current?.focus();
  }

  async function save() {
    if (isSaving || disabled) return;

    if (!filename.trim()) {
      setError("Please enter a filename.");
      return;
    }

    if (!text.trim()) {
      setError("There is no readable text to export.");
      return;
    }

    setIsSaving(true);
    onSavingChange?.(true);
    setError("");

    try {
      await exportWord(title, text, filename);
      closePopover();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not export the document."
      );
    } finally {
      setIsSaving(false);
      onSavingChange?.(false);
    }
  }

  return (
    <div
      className="word-export"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.stopPropagation();

          if (!isSaving) closePopover();
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="word-export-trigger"
        disabled={disabled || isSaving}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={() => {
          if (isOpen) {
            closePopover();
          } else {
            setFilename(defaultFilename);
            setError("");
            setIsOpen(true);
          }
        }}
      >
        <img src={downloadIcon} alt="" />
{buttonLabel}
      </button>

      {isOpen && (
        <form
          id={panelId}
          className="word-export-popover"
          aria-label="Export to Word"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <h3>Export to Word</h3>

          <label>
            Filename

            <div className="word-export-filename">
              <input
                ref={inputRef}
                type="text"
                value={filename}
                disabled={isSaving}
                onChange={(event) =>
                  setFilename(event.target.value)
                }
                placeholder="Enter a filename"
              />

              <span>.docx</span>
            </div>
          </label>

          {error && (
            <p className="word-export-error" role="alert">
              {error}
            </p>
          )}

          <div className="word-export-actions">
            <button
              type="button"
              disabled={isSaving}
              onClick={closePopover}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="word-export-save"
              disabled={!filename.trim() || isSaving || disabled}
            >
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default WordExport;