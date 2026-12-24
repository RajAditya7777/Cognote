import { MAX_PDF_BYTES, MAX_SOURCE_LENGTH } from './limits';

/** Reads a PDF's text in the browser. Pages are joined with form feeds, so page numbers survive. */
export async function extractPdfText(file) {
  if (file.size > MAX_PDF_BYTES) throw new Error('This PDF is larger than 30 MB');
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise;
    const pages = [];
    let length = 0;
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      const text = items.map((item) => (item.str ?? '') + (item.hasEOL ? '\n' : '')).join('').replaceAll('\f', ' ');
      page.cleanup();
      length += text.length + 1;
      if (length > MAX_SOURCE_LENGTH) throw new Error('This document is too long. Try splitting it.');
      pages.push(text);
    }
    if (!pages.some((text) => text.trim())) {
      throw new Error('No text found. Scanned PDFs are not supported yet.');
    }
    return pages.join('\f');
  } catch (error) {
    if (error.name === 'PasswordException') throw new Error('This PDF is password-protected');
    if (error.name === 'InvalidPDFException') throw new Error('This file is not a valid PDF');
    throw error;
  } finally {
    await task.destroy();
  }
}
