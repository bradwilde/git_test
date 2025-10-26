/**
 * Main application logic for Remembered app
 * Handles UI interactions, Web Speech API, and coordinates parser + storage
 */

// Global state
let currentFilters = {
    query: '',
    anchor_type: '',
    recent: false
};
let editingMemoryId = null;

// Web Speech API recognition
let recognition = null;
let isListening = false;

// DOM Elements
const rememberInput = document.getElementById('remember-input');
const micButton = document.getElementById('mic-button');
const saveButton = document.getElementById('save-button');
const validationMessage = document.getElementById('validation-message');
const toast = document.getElementById('toast');
const searchInput = document.getElementById('search-input');
const filterAnchorType = document.getElementById('filter-anchor-type');
const filterRecent = document.getElementById('filter-recent');
const clearFilters = document.getElementById('clear-filters');
const exportButton = document.getElementById('export-button');
const importButton = document.getElementById('import-button');
const importFile = document.getElementById('import-file');
const resultsList = document.getElementById('results-list');
const resultsCount = document.getElementById('results-count');
const emptyState = document.getElementById('empty-state');
const editModal = document.getElementById('edit-modal');
const editForm = document.getElementById('edit-form');

/**
 * Initialize the application
 */
async function init() {
    try {
        // Initialize storage
        await memoryStorage.init();
        console.log('Storage initialized');

        // Initialize Web Speech API
        initSpeechRecognition();

        // Set up event listeners
        setupEventListeners();

        // Load and display memories
        await loadMemories();

        console.log('App initialized successfully');
    } catch (error) {
        console.error('Failed to initialize app:', error);
        showToast('Failed to initialize app', 'error');
    }
}

/**
 * Initialize Web Speech API
 */
function initSpeechRecognition() {
    // Check if Web Speech API is supported
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        console.warn('Web Speech API not supported');
        micButton.disabled = true;
        micButton.title = 'Voice input not supported in this browser';
        return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        isListening = true;
        micButton.classList.add('listening');
        console.log('Speech recognition started');
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        rememberInput.value = transcript;
        rememberInput.focus();
        console.log('Transcript:', transcript);
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
            showToast('Microphone access denied', 'error');
        } else {
            showToast('Speech recognition error', 'error');
        }
    };

    recognition.onend = () => {
        isListening = false;
        micButton.classList.remove('listening');
        console.log('Speech recognition ended');
    };
}

/**
 * Set up all event listeners
 */
function setupEventListeners() {
    // Remember input - Enter key to save
    rememberInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSave();
        }
    });

    // Mic button
    micButton.addEventListener('click', handleMicClick);

    // Save button
    saveButton.addEventListener('click', handleSave);

    // Search input
    searchInput.addEventListener('input', (e) => {
        currentFilters.query = e.target.value;
        loadMemories();
    });

    // Filter by anchor type
    filterAnchorType.addEventListener('change', (e) => {
        currentFilters.anchor_type = e.target.value;
        loadMemories();
    });

    // Filter recent
    filterRecent.addEventListener('click', () => {
        currentFilters.recent = !currentFilters.recent;
        filterRecent.classList.toggle('active', currentFilters.recent);
        loadMemories();
    });

    // Clear filters
    clearFilters.addEventListener('click', () => {
        currentFilters = { query: '', anchor_type: '', recent: false };
        searchInput.value = '';
        filterAnchorType.value = '';
        filterRecent.classList.remove('active');
        loadMemories();
    });

    // Export button
    exportButton.addEventListener('click', handleExport);

    // Import button
    importButton.addEventListener('click', () => {
        importFile.click();
    });

    // Import file
    importFile.addEventListener('change', handleImport);

    // Edit form
    editForm.addEventListener('submit', handleEditSave);

    // Modal close buttons
    document.querySelectorAll('.modal-close, .modal-cancel').forEach(button => {
        button.addEventListener('click', closeEditModal);
    });

    // Close modal on backdrop click
    editModal.addEventListener('click', (e) => {
        if (e.target === editModal) {
            closeEditModal();
        }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyboardShortcuts);
}

/**
 * Handle keyboard shortcuts
 */
function handleKeyboardShortcuts(e) {
    // Ignore if typing in input/textarea or modal is open
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || editModal.style.display !== 'none') {
        return;
    }

    switch (e.key) {
        case '/':
            e.preventDefault();
            searchInput.focus();
            break;
        case 'r':
            e.preventDefault();
            rememberInput.focus();
            break;
        case 'm':
            e.preventDefault();
            handleMicClick();
            break;
    }
}

/**
 * Handle microphone button click
 */
function handleMicClick() {
    if (!recognition) {
        showToast('Voice input not available', 'error');
        return;
    }

    if (isListening) {
        recognition.stop();
    } else {
        try {
            recognition.start();
        } catch (error) {
            console.error('Failed to start recognition:', error);
            showToast('Failed to start voice input', 'error');
        }
    }
}

/**
 * Handle save button click
 */
async function handleSave() {
    const input = rememberInput.value.trim();

    // Clear validation message
    validationMessage.textContent = '';

    if (!input) {
        validationMessage.textContent = 'Please enter something to remember';
        return;
    }

    try {
        // Parse the input
        const parsed = parseMemoryInput(input);

        if (!parsed) {
            validationMessage.textContent = 'Could not parse input';
            return;
        }

        // Validate
        const validation = validateMemory(parsed);
        if (!validation.valid) {
            validationMessage.textContent = validation.errors.join(', ');
            return;
        }

        // Save to storage
        await memoryStorage.create(parsed);

        // Clear input
        rememberInput.value = '';

        // Show success toast
        showToast('Saved!');

        // Reload memories
        await loadMemories();
    } catch (error) {
        console.error('Failed to save memory:', error);
        validationMessage.textContent = 'Failed to save memory';
    }
}

/**
 * Load and display memories
 */
async function loadMemories() {
    try {
        const memories = await memoryStorage.getAll(currentFilters);

        // Update results count
        resultsCount.textContent = `${memories.length} ${memories.length === 1 ? 'memory' : 'memories'}`;

        // Show/hide empty state
        if (memories.length === 0) {
            resultsList.innerHTML = '';
            emptyState.style.display = 'block';
        } else {
            emptyState.style.display = 'none';
            renderMemories(memories);
        }
    } catch (error) {
        console.error('Failed to load memories:', error);
        showToast('Failed to load memories', 'error');
    }
}

/**
 * Render memories to the DOM
 */
function renderMemories(memories) {
    resultsList.innerHTML = '';

    memories.forEach(memory => {
        const card = createMemoryCard(memory);
        resultsList.appendChild(card);
    });
}

/**
 * Create a memory card element
 */
function createMemoryCard(memory) {
    const card = document.createElement('div');
    card.className = 'memory-card';
    card.setAttribute('role', 'listitem');

    const header = document.createElement('div');
    header.className = 'memory-header';

    const name = document.createElement('div');
    name.className = 'memory-name';
    name.textContent = memory.name;

    const actions = document.createElement('div');
    actions.className = 'memory-actions';

    const editButton = document.createElement('button');
    editButton.className = 'action-button';
    editButton.textContent = 'Edit';
    editButton.setAttribute('aria-label', `Edit ${memory.name}`);
    editButton.addEventListener('click', () => handleEdit(memory));

    const deleteButton = document.createElement('button');
    deleteButton.className = 'action-button delete';
    deleteButton.textContent = 'Delete';
    deleteButton.setAttribute('aria-label', `Delete ${memory.name}`);
    deleteButton.addEventListener('click', () => handleDelete(memory));

    actions.appendChild(editButton);
    actions.appendChild(deleteButton);

    header.appendChild(name);
    header.appendChild(actions);

    const details = document.createElement('div');
    details.className = 'memory-details';

    // Role
    if (memory.role) {
        const roleField = createField('Role:', memory.role);
        details.appendChild(roleField);
    }

    // Anchor
    if (memory.anchor_type && memory.anchor_value) {
        const anchorField = document.createElement('div');
        anchorField.className = 'memory-field';

        const label = document.createElement('span');
        label.className = 'field-label';
        label.textContent = 'Anchor:';

        const value = document.createElement('span');
        value.className = 'field-value';

        const badge = document.createElement('span');
        badge.className = `anchor-badge ${memory.anchor_type}`;
        badge.textContent = memory.anchor_type;

        value.appendChild(badge);
        value.appendChild(document.createTextNode(` ${memory.anchor_value}`));

        anchorField.appendChild(label);
        anchorField.appendChild(value);
        details.appendChild(anchorField);
    }

    // Note
    if (memory.note) {
        const noteField = createField('Note:', memory.note);
        details.appendChild(noteField);
    }

    // Timestamp
    const timestamp = document.createElement('div');
    timestamp.className = 'memory-timestamp';
    timestamp.textContent = formatDate(memory.created_at);

    card.appendChild(header);
    card.appendChild(details);
    card.appendChild(timestamp);

    return card;
}

/**
 * Create a field element
 */
function createField(label, value) {
    const field = document.createElement('div');
    field.className = 'memory-field';

    const labelSpan = document.createElement('span');
    labelSpan.className = 'field-label';
    labelSpan.textContent = label;

    const valueSpan = document.createElement('span');
    valueSpan.className = 'field-value';
    valueSpan.textContent = value;

    field.appendChild(labelSpan);
    field.appendChild(valueSpan);

    return field;
}

/**
 * Format date for display
 */
function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;

    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

/**
 * Handle edit button click
 */
function handleEdit(memory) {
    editingMemoryId = memory.id;

    // Populate form
    document.getElementById('edit-id').value = memory.id;
    document.getElementById('edit-name').value = memory.name;
    document.getElementById('edit-role').value = memory.role || '';
    document.getElementById('edit-anchor-type').value = memory.anchor_type || '';
    document.getElementById('edit-anchor-value').value = memory.anchor_value || '';
    document.getElementById('edit-note').value = memory.note || '';

    // Show modal
    editModal.style.display = 'flex';
}

/**
 * Handle edit form save
 */
async function handleEditSave(e) {
    e.preventDefault();

    try {
        const updates = {
            name: document.getElementById('edit-name').value.trim(),
            role: document.getElementById('edit-role').value.trim() || null,
            anchor_type: document.getElementById('edit-anchor-type').value || null,
            anchor_value: document.getElementById('edit-anchor-value').value.trim() || null,
            note: document.getElementById('edit-note').value.trim() || null
        };

        await memoryStorage.update(editingMemoryId, updates);

        closeEditModal();
        showToast('Updated!');
        await loadMemories();
    } catch (error) {
        console.error('Failed to update memory:', error);
        showToast('Failed to update memory', 'error');
    }
}

/**
 * Close edit modal
 */
function closeEditModal() {
    editModal.style.display = 'none';
    editingMemoryId = null;
    editForm.reset();
}

/**
 * Handle delete button click
 */
async function handleDelete(memory) {
    if (!confirm(`Delete memory of ${memory.name}?`)) {
        return;
    }

    try {
        await memoryStorage.delete(memory.id);
        showToast('Deleted');
        await loadMemories();
    } catch (error) {
        console.error('Failed to delete memory:', error);
        showToast('Failed to delete memory', 'error');
    }
}

/**
 * Handle export
 */
async function handleExport() {
    try {
        const json = await memoryStorage.exportJSON();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `remembered-export-${Date.now()}.json`;
        a.click();

        URL.revokeObjectURL(url);
        showToast('Exported!');
    } catch (error) {
        console.error('Failed to export:', error);
        showToast('Failed to export', 'error');
    }
}

/**
 * Handle import
 */
async function handleImport(e) {
    const file = e.target.files[0];
    if (!file) return;

    try {
        const text = await file.text();
        const count = await memoryStorage.importJSON(text);

        showToast(`Imported ${count} memories!`);
        await loadMemories();
    } catch (error) {
        console.error('Failed to import:', error);
        showToast(`Import failed: ${error.message}`, 'error');
    } finally {
        // Reset file input
        importFile.value = '';
    }
}

/**
 * Show toast notification
 */
function showToast(message, type = 'success') {
    toast.textContent = message;
    toast.style.background = type === 'error' ? 'var(--error-color)' : 'var(--success-color)';
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
