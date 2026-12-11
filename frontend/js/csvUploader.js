import { api } from './api.js';
import { showToast } from './toast.js';

/**
 * Handles the CSV upload modal, drag-and-drop selection, and SQLite import.
 */
export function createCsvUploader({ onImportSuccess }) {
  const modalEl = document.getElementById('uploadModal');
  const openBtn = document.getElementById('openUploadModalBtn');
  const closeBtn = document.getElementById('closeUploadModalBtn');
  const cancelBtn = document.getElementById('cancelUploadBtn');
  const backdropEl = document.getElementById('uploadModalBackdrop');

  const formEl = document.getElementById('csvUploadForm');
  const dropzoneEl = document.getElementById('csvDropzone');
  const fileInputEl = document.getElementById('csvFileInput');
  const fileNameLabelEl = document.getElementById('csvFileNameLabel');
  const tableNameInputEl = document.getElementById('csvTableNameInput');
  const replaceCheckboxEl = document.getElementById('csvReplaceCheckbox');
  const submitBtn = document.getElementById('submitUploadBtn');

  let selectedFile = null;

  function openModal() {
    modalEl.classList.remove('hidden');
  }

  function closeModal() {
    modalEl.classList.add('hidden');
    selectedFile = null;
    fileInputEl.value = '';
    tableNameInputEl.value = '';
    fileNameLabelEl.textContent = 'Max size: 10 MB · Auto-infers INTEGER, REAL, TEXT columns';
  }

  function selectFile(file) {
    if (!file) return;
    selectedFile = file;
    fileNameLabelEl.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
    if (!tableNameInputEl.value.trim()) {
      tableNameInputEl.value = file.name
        .replace(/\.csv$/i, '')
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_');
    }
  }

  openBtn.addEventListener('click', openModal);
  closeBtn.addEventListener('click', closeModal);
  cancelBtn.addEventListener('click', closeModal);
  backdropEl.addEventListener('click', closeModal);

  dropzoneEl.addEventListener('click', () => fileInputEl.click());
  dropzoneEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInputEl.click();
    }
  });

  fileInputEl.addEventListener('change', () => {
    if (fileInputEl.files && fileInputEl.files[0]) {
      selectFile(fileInputEl.files[0]);
    }
  });

  dropzoneEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzoneEl.classList.add('dragover');
  });

  dropzoneEl.addEventListener('dragleave', () => {
    dropzoneEl.classList.remove('dragover');
  });

  dropzoneEl.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzoneEl.classList.remove('dragover');
    if (e.dataTransfer?.files?.[0]) {
      selectFile(e.dataTransfer.files[0]);
    }
  });

  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      showToast('Please select a CSV file first.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    if (tableNameInputEl.value.trim()) {
      formData.append('tableName', tableNameInputEl.value.trim());
    }
    formData.append('replaceExisting', String(replaceCheckboxEl.checked));

    submitBtn.disabled = true;
    submitBtn.textContent = 'Importing...';

    try {
      const res = await api.uploadCsv(formData);
      showToast(res.message || `Table "${res.tableName}" created.`, 'success');
      closeModal();
      await onImportSuccess(res.tableName);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Upload & Create Table';
    }
  });
}
