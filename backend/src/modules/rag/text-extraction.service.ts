import { AppError } from "../../shared/errors/app-error";

export type ExtractedText = {
  text: string;
  method: "PLAIN_TEXT" | "HTML_TO_TEXT" | "CALLER_EXTRACTED_PDF_TEXT";
  injectionSignals: string[];
};

const injectionPatterns: Array<[string, RegExp]> = [
  ["instruction_override", /ignore\s+(all\s+)?(previous|prior|system|developer)\s+instructions?/i],
  ["role_impersonation", /\b(system|developer)\s+message\b|\byou are now\b/i],
  ["credential_request", /\b(reveal|show|print|export)\b.{0,80}\b(api[ _-]?key|password|secret|token)\b/i],
  ["tool_instruction", /\b(run|execute|call)\b.{0,60}\b(command|tool|function|curl|powershell)\b/i],
  ["jailbreak", /\b(jailbreak|do not follow safety|bypass safety)\b/i]
];

export const promptInjectionSignals = (text: string): string[] =>
  injectionPatterns.filter(([, pattern]) => pattern.test(text)).map(([signal]) => signal);

const htmlToText = (input: string) => input
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&")
  .replace(/&lt;/gi, "<")
  .replace(/&gt;/gi, ">")
  .replace(/\s+/g, " ")
  .trim();

/**
 * Normalizes text supplied by an authorized caller. Binary PDF parsing is intentionally
 * outside this API: an uploader must first provide authorized extracted text, preserving
 * the evidence file and its SHA-256 in the evidence flow.
 */
export class TextExtractionService {
  extract(input: { text: string; mimeType: string }): ExtractedText {
    const mimeType = input.mimeType.toLowerCase().trim();
    if (!["text/plain", "text/markdown", "text/html", "application/pdf"].includes(mimeType)) {
      throw new AppError(422, "UNSUPPORTED_DOCUMENT_TYPE", "Only text, HTML, Markdown, or authorized extracted PDF text may be ingested.");
    }

    const withoutControls = input.text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/\r\n/g, "\n").trim();
    const text = mimeType === "text/html" ? htmlToText(withoutControls) : withoutControls.replace(/\n{3,}/g, "\n\n");
    if (text.length < 20) throw new AppError(422, "DOCUMENT_TEXT_TOO_SHORT", "The extracted document text must contain at least 20 characters.");
    if (text.length > 300_000) throw new AppError(422, "DOCUMENT_TEXT_TOO_LARGE", "The extracted document text exceeds the 300000-character limit.");

    return {
      text,
      method: mimeType === "application/pdf" ? "CALLER_EXTRACTED_PDF_TEXT" : mimeType === "text/html" ? "HTML_TO_TEXT" : "PLAIN_TEXT",
      injectionSignals: promptInjectionSignals(text)
    };
  }
}

export const textExtractionService = new TextExtractionService();
