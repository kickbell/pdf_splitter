import * as pdfjsLib from "../lib/pdfjs/pdf.min.mjs";
import { createZip } from "./zip.js";

const runtimeUrl = (path) => globalThis.chrome?.runtime?.getURL?.(path) ?? `../${path}`;

pdfjsLib.GlobalWorkerOptions.workerSrc = runtimeUrl("lib/pdfjs/pdf.worker.min.mjs");

const elements = {
  pdfInput: document.querySelector("#pdfInput"),
  dropZone: document.querySelector("#dropZone"),
  fileSummary: document.querySelector("#fileSummary"),
  fileName: document.querySelector("#fileName"),
  format: document.querySelector("#format"),
  dpi: document.querySelector("#dpi"),
  firstPage: document.querySelector("#firstPage"),
  lastPage: document.querySelector("#lastPage"),
  password: document.querySelector("#password"),
  progressBar: document.querySelector("#progressBar"),
  statusText: document.querySelector("#statusText"),
  convertButton: document.querySelector("#convertButton"),
  cancelButton: document.querySelector("#cancelButton"),
};

let selectedFile = null;
let activeJob = null;

function setStatus(text, percent = 0) {
  elements.statusText.textContent = text;
  elements.progressBar.style.width = `${Math.max(0, Math.min(100, percent))}%`;
}

function setBusy(isBusy) {
  elements.convertButton.disabled = isBusy || !selectedFile;
  elements.cancelButton.disabled = !isBusy;
  elements.pdfInput.disabled = isBusy;
  elements.format.disabled = isBusy;
  elements.dpi.disabled = isBusy;
  elements.firstPage.disabled = isBusy;
  elements.lastPage.disabled = isBusy;
  elements.password.disabled = isBusy;
}

function sanitizeName(name) {
  return name
    .replace(/\.pdf$/i, "")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim() || "document";
}

function pageLabel(index, total) {
  const width = String(total).length;
  return String(index).padStart(width, "0");
}

function validateRange(totalPages) {
  const first = elements.firstPage.value ? Number(elements.firstPage.value) : 1;
  const last = elements.lastPage.value ? Number(elements.lastPage.value) : totalPages;

  if (!Number.isInteger(first) || !Number.isInteger(last)) {
    throw new Error("페이지 범위는 숫자로 입력하세요.");
  }

  if (first < 1 || last < 1 || first > last || last > totalPages) {
    throw new Error(`페이지 범위는 1부터 ${totalPages} 사이여야 합니다.`);
  }

  return { first, last };
}

function canvasToBlob(canvas, format) {
  const type = format === "jpeg" ? "image/jpeg" : "image/png";
  const quality = format === "jpeg" ? 0.92 : undefined;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("이미지 생성에 실패했습니다."));
        }
      },
      type,
      quality,
    );
  });
}

async function loadPdf(file) {
  const data = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data,
    password: elements.password.value || undefined,
  });

  return loadingTask.promise;
}

async function renderPage(pdf, pageNumber, scale, format) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: format !== "jpeg" });

  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  if (format === "jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  await page.render({ canvasContext: context, viewport }).promise;
  const blob = await canvasToBlob(canvas, format);

  canvas.width = 0;
  canvas.height = 0;
  page.cleanup();

  return blob;
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function convertSelectedFile() {
  if (!selectedFile) {
    return;
  }

  const job = { cancelled: false };
  activeJob = job;
  let pdf;
  setBusy(true);
  setStatus("PDF 여는 중", 4);

  try {
    pdf = await loadPdf(selectedFile);
    const { first, last } = validateRange(pdf.numPages);
    const total = last - first + 1;
    const format = elements.format.value;
    const extension = format === "jpeg" ? "jpg" : "png";
    const scale = Number(elements.dpi.value) / 72;
    const baseName = sanitizeName(selectedFile.name);
    const files = [];

    elements.fileSummary.textContent = `${pdf.numPages}페이지`;

    for (let pageNumber = first; pageNumber <= last; pageNumber += 1) {
      if (job.cancelled) {
        throw new Error("변환이 취소되었습니다.");
      }

      const current = pageNumber - first + 1;
      setStatus(`${current}/${total} 페이지 변환 중`, 8 + (current - 1) * (82 / total));
      const blob = await renderPage(pdf, pageNumber, scale, format);
      files.push({
        name: `${baseName}_page_${pageLabel(pageNumber, pdf.numPages)}.${extension}`,
        bytes: blob,
      });
    }

    if (job.cancelled) {
      throw new Error("변환이 취소되었습니다.");
    }

    setStatus("ZIP 생성 중", 94);
    const zipBlob = await createZip(files);
    downloadBlob(zipBlob, `${baseName}_images.zip`);
    setStatus(`${files.length}개 이미지 다운로드 완료`, 100);
  } catch (error) {
    const message = error?.name === "PasswordException"
      ? "PDF 비밀번호를 확인하세요."
      : error.message || "변환 중 오류가 발생했습니다.";
    setStatus(message, 0);
  } finally {
    await pdf?.destroy();
    activeJob = null;
    setBusy(false);
  }
}

function acceptFile(file) {
  if (!file) {
    return;
  }

  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    setStatus("PDF 파일만 선택할 수 있습니다.", 0);
    return;
  }

  selectedFile = file;
  elements.fileName.textContent = file.name;
  elements.fileSummary.textContent = `${(file.size / 1024 / 1024).toFixed(2)} MB`;
  elements.convertButton.disabled = false;
  setStatus("대기 중", 0);
}

elements.pdfInput.addEventListener("change", () => {
  acceptFile(elements.pdfInput.files?.[0]);
});

elements.dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  elements.dropZone.classList.add("is-dragging");
});

elements.dropZone.addEventListener("dragleave", () => {
  elements.dropZone.classList.remove("is-dragging");
});

elements.dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  elements.dropZone.classList.remove("is-dragging");
  const file = event.dataTransfer.files?.[0];
  elements.pdfInput.files = event.dataTransfer.files;
  acceptFile(file);
});

elements.convertButton.addEventListener("click", convertSelectedFile);

elements.cancelButton.addEventListener("click", () => {
  if (activeJob) {
    activeJob.cancelled = true;
    setStatus("취소 중", 0);
  }
});
