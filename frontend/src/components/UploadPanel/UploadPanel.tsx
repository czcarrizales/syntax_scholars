import { useRef, useState } from "react";
import type { DragEvent, ReactNode } from "react";

import type { Book } from "../../types/book";
import "./UploadPanel.css";
import uploadIcon from "../../assets/icons/upload.svg";
import readIcon from "../../assets/icons/read.svg";
import listenIcon from "../../assets/icons/listen.svg";
import summarizeIcon from "../../assets/icons/summarize.svg";

type UploadPanelProps = {
  file: File | null;
  book: Book | null;
  message: string;
  isUploading: boolean;
  onFilesSelected: (files: File[]) => void;
  onProcess: () => void;
  onCancel: () => void;
  exportAction?: ReactNode;
};

function UploadPanel({
  file,
  book,
  message,
  isUploading,
  onFilesSelected,
  onProcess,
  onCancel,
  exportAction,
}: UploadPanelProps) {
  const [isDragging, setIsDragging] = useState(false);
  // Drag events can fire multiple times when moving
  // over stuff inside the box. This keeps it from flickering.
  const dragDepth = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;

    event.preventDefault();

    if (isUploading) return;

    dragDepth.current += 1;
    setIsDragging(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;

    event.preventDefault();

    event.dataTransfer.dropEffect = isUploading ? "none" : "copy";
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();

    dragDepth.current = Math.max(0, dragDepth.current - 1);

    if (dragDepth.current === 0) {
      setIsDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();

    dragDepth.current = 0;
    setIsDragging(false);

    if (isUploading) return;

    const droppedFiles = Array.from(event.dataTransfer.files);
    // Clear the file picker so it doesn't keep
    // an older file selected.
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    onFilesSelected(droppedFiles);
  }

  // Once the PDF is ready, shrink the upload section
  // so there's more room for actually reading.
  if (book) {
    return (
      <section
        className="upload-panel upload-panel--compact"
        aria-label="Current document"
      >
        <span className="current-document-name" title={book.title}>
          {book.title}
        </span>

        <input
          ref={fileInputRef}
          id="pdf-file-input"
          className="file-picker-input"
          type="file"
          accept=".pdf,application/pdf"
          disabled={isUploading}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";

            if (files.length > 0) {
              onFilesSelected(files);
            }
          }}
        />

        <div className="document-header-actions">
          {exportAction}

          <label htmlFor="pdf-file-input" className="file-picker-button">
            Change PDF
          </label>
        </div>
      </section>
    );
  }

  return (
    <section className="upload-panel upload-panel--landing">
      <header className="upload-heading">
        <h2>Read at your own pace.</h2>
        <p>Upload a PDF to read, listen, and explore its main ideas.</p>
      </header>

      <div
        className={[
          "upload-dropzone",
          isDragging ? "drag-active" : "",
          isUploading ? "upload-disabled" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          id="pdf-file-input"
          className="file-picker-input"
          type="file"
          accept=".pdf,application/pdf"
          disabled={isUploading}
          onChange={(event) => {
            onFilesSelected(Array.from(event.currentTarget.files ?? []));

            // Allow reselecting the same file.
            event.currentTarget.value = "";
          }}
        />

        {file ? (
          <div className="selected-file-row">
            <span className="selected-file-name" title={file.name}>
              {file.name}
            </span>

            <label htmlFor="pdf-file-input" className="file-picker-button">
              Change PDF
            </label>
          </div>
        ) : (
          <div className="empty-dropzone">
            <img src={uploadIcon} className="upload-icon" alt="" />
            <span className="drop-title">Drop a PDF here</span>

            <label htmlFor="pdf-file-input" className="file-picker-button">
              Choose PDF
            </label>
          </div>
        )}
      </div>

      {file && (
        <div className="upload-actions">
          <button
            type="button"
            className="process-button"
            onClick={onProcess}
            disabled={isUploading}
          >
            {isUploading && (
              <span
                className="summary-spinner upload-spinner"
                aria-hidden="true"
              />
            )}

            {isUploading ? "Processing..." : "Process PDF"}
          </button>

          {isUploading && (
            <button type="button" className="cancel-button" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      )}

      {message && !isUploading && (
        <p className="upload-message" role="status">
          {message}
        </p>
      )}

      <div className="upload-features">
        <div>
          <span className="feature-icon">
            <img src={readIcon} alt="" />
          </span>
          <h3>Read</h3>
          <p>Customize your reading experience.</p>
        </div>

        <div>
          <span className="feature-icon">
            <img src={listenIcon} alt="" />
          </span>
          <h3>Listen</h3>
          <p>Have documents read aloud.</p>
        </div>

        <div>
          <span className="feature-icon">
            <img src={summarizeIcon} alt="" />
          </span>
          <h3>Summarize</h3>
          <p>Focus on the main ideas.</p>
        </div>
      </div>

      <footer className="upload-credit">Syntax Scholars · CMPS 3350</footer>
    </section>
  );
}

export default UploadPanel;
