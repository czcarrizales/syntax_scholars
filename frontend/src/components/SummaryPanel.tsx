import type { Book } from "../types/book";
import { useEffect, useRef, useState } from "react";
import WordExport from "./WordExport/WordExport";
import summarizeIcon from "../assets/icons/summarize.svg";

type SummaryPanelProps = {
  isActive: boolean;
  book: Book;
  voices: SpeechSynthesisVoice[];
  selectedVoice: string;
  speechRate: number;
  isPageSpeaking: boolean;
  onSummaryStart: () => void;
};

function SummaryPanel({
  isActive,
  book,
  voices,
  selectedVoice,
  speechRate,
  isPageSpeaking,
  onSummaryStart,
}: SummaryPanelProps) {
  const [summary, setSummary] = useState("");
  const [generatedRange, setGeneratedRange] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [startPage, setStartPage] = useState(1);
  const [endPage, setEndPage] = useState(book.pages.length);
  const [summaryLength, setSummaryLength] = useState<
    "short" | "medium" | "detailed"
  >("medium");
  const [isSavingSummary, setIsSavingSummary] = useState(false);
  const [isReadingSummary, setIsReadingSummary] = useState(false);
  const summarySpeechRef = useRef<SpeechSynthesisUtterance | null>(null);

  function toggleSummarySpeech() {
    if (summarySpeechRef.current) {
      summarySpeechRef.current = null;
      window.speechSynthesis.cancel();
      setIsReadingSummary(false);
      return;
    }

    if (!summary.trim()) return;

    onSummaryStart();
    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(summary);
    const voice = voices.find((voice) => voice.name === selectedVoice);

    if (voice) {
      speech.voice = voice;
    }

    speech.rate = speechRate;
    speech.pitch = 1;

    function finishReading() {
      if (summarySpeechRef.current === speech) {
        summarySpeechRef.current = null;
        setIsReadingSummary(false);
      }
    }

    speech.onend = finishReading;
    speech.onerror = finishReading;

    summarySpeechRef.current = speech;
    setIsReadingSummary(true);
    window.speechSynthesis.speak(speech);
  }

  useEffect(() => {
    setIsReadingSummary(false);

    return () => {
      if (summarySpeechRef.current) {
        summarySpeechRef.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, [summary, book]);

  useEffect(() => {
    if (isPageSpeaking) {
      summarySpeechRef.current = null;
      setIsReadingSummary(false);
    }
  }, [isPageSpeaking]);

  useEffect(() => {
    if (!isActive) {
      if (summarySpeechRef.current) {
        summarySpeechRef.current = null;
        window.speechSynthesis.cancel();
      }

      setIsReadingSummary(false);
    }
  }, [isActive]);

  async function summarizePdf() {
    if (isLoading || isSavingSummary) return;

    if (
      !Number.isInteger(startPage) ||
      !Number.isInteger(endPage) ||
      startPage < 1 ||
      endPage > book.pages.length ||
      startPage > endPage
    ) {
      setError("Enter a valid page range within this PDF.");
      return;
    }

    const text = book.pages
      .slice(startPage - 1, endPage)
      .map((page) => page.text)
      .join("\n\n")
      .trim();

    if (!text) {
      setError("The selected pages have no readable text to summarize.");
      return;
    }

    setIsLoading(true);
    setError("");
    setSummary("");

    try {
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, length: summaryLength }),
      });

      if (!response.ok) {
        throw new Error("Could not summarize the PDF. Please try again.");
      }

      const data = await response.json();

      if (typeof data.summary !== "string" || !data.summary.trim()) {
        throw new Error("The service returned an invalid summary.");
      }

      setSummary(data.summary.trim());
      setGeneratedRange(`${startPage}–${endPage}`);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not connect to the summary service.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="summary-panel">
      <div className="summary-header">
        <div className="summary-page-range">
          <label>
            From page:
            <input
              type="number"
              min={1}
              max={book.pages.length}
              value={startPage}
              disabled={isLoading || isSavingSummary}
              onChange={(event) => setStartPage(Number(event.target.value))}
            />
          </label>

          <label>
            To page:
            <input
              type="number"
              min={1}
              max={book.pages.length}
              value={endPage}
              disabled={isLoading || isSavingSummary}
              onChange={(event) => setEndPage(Number(event.target.value))}
            />
          </label>
        </div>

        <label>
          Summary length:
          <select
            value={summaryLength}
            disabled={isLoading}
            onChange={(event) => {
              const value = event.target.value;

              if (
                value === "short" ||
                value === "medium" ||
                value === "detailed"
              ) {
                setSummaryLength(value);
              }
            }}
          >
            <option value="short">Short</option>
            <option value="medium">Medium</option>
            <option value="detailed">Detailed</option>
          </select>
        </label>

        <button
    type="button"
    className="summarize-button"
    onClick={summarizePdf}
          disabled={isLoading || isSavingSummary}
        >
          {isLoading
            ? "Summarizing..."
            : summary
              ? "Summarize again"
              : "Summarize PDF"}
        </button>
      </div>

      {error && (
    <p className="summary-error" role="alert">
        {error}
    </p>
)}

{isLoading ? (
    <div className="summary-empty" role="status">
        <div className="summary-spinner" />

        <h2>Generating your summary...</h2>

        <p>Processing pages {startPage}–{endPage}.</p>
    </div>
) : summary ? (
    <>
        <div className="summary-result-actions">
            <span className="summary-result-range">
                Pages {generatedRange}
            </span>

            <button
                type="button"
                className={
                    isReadingSummary
                        ? "summary-speech stop"
                        : "summary-speech play"
                }
                onClick={toggleSummarySpeech}
                aria-pressed={isReadingSummary}
            >
                {isReadingSummary
                    ? "■ Stop"
                    : "▶ Play Summary"}
            </button>

            <WordExport
                title={`Summary of ${book.title}`}
                text={summary}
                defaultFilename={
                    `${book.title.replace(/\.pdf$/i, "")}-summary`
                }
                buttonLabel="Export Summary"
                disabled={isLoading}
                onSavingChange={setIsSavingSummary}
            />
        </div>

        <div className="summary-content" aria-live="polite">
            <h2>Summary</h2>
            <p>{summary}</p>
        </div>
    </>
) : (
    <div className="summary-empty">
        <div className="summary-empty-icon">
            <img src={summarizeIcon} alt="" />
        </div>

        <h2>Create a summary</h2>

        <p>
            Choose a page range and summary length
            to explore the main ideas of your document.
        </p>

        <span>
            Summarize the entire document or just a few pages.
        </span>
    </div>
)}
    </section>
  );
}

export default SummaryPanel;
