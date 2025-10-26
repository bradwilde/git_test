/**
 * IndexedDB storage wrapper for Remembered app
 * Provides local-first storage with optional server sync
 */

const DB_NAME = 'RememberedDB';
const DB_VERSION = 1;
const STORE_NAME = 'memories';
const SERVER_URL = 'http://localhost:8000'; // Optional server

class MemoryStorage {
    constructor() {
        this.db = null;
        this.serverAvailable = false;
    }

    /**
     * Initialize the database
     * @returns {Promise<void>}
     */
    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => {
                reject(new Error('Failed to open IndexedDB'));
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                this.checkServerAvailability();
                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Create object store if it doesn't exist
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    const objectStore = db.createObjectStore(STORE_NAME, {
                        keyPath: 'id',
                        autoIncrement: true
                    });

                    // Create indexes for searching
                    objectStore.createIndex('name', 'name', { unique: false });
                    objectStore.createIndex('anchor_value', 'anchor_value', { unique: false });
                    objectStore.createIndex('created_at', 'created_at', { unique: false });
                }
            };
        });
    }

    /**
     * Check if server is available
     */
    async checkServerAvailability() {
        try {
            const response = await fetch(`${SERVER_URL}/`, { method: 'GET', signal: AbortSignal.timeout(1000) });
            this.serverAvailable = response.ok;
        } catch (error) {
            this.serverAvailable = false;
        }
    }

    /**
     * Create a new memory
     * @param {Object} memory - Memory object (without id)
     * @returns {Promise<Object>} Created memory with id
     */
    async create(memory) {
        // Add timestamps
        const now = new Date().toISOString();
        const memoryWithTimestamps = {
            ...memory,
            created_at: now,
            updated_at: now
        };

        // Save to IndexedDB
        const id = await this._addToIndexedDB(memoryWithTimestamps);
        const savedMemory = { ...memoryWithTimestamps, id };

        // Try to sync to server if available
        if (this.serverAvailable) {
            try {
                await this._syncToServer('create', savedMemory);
            } catch (error) {
                console.warn('Server sync failed, but saved locally:', error);
            }
        }

        return savedMemory;
    }

    /**
     * Get all memories
     * @param {Object} options - Query options
     * @returns {Promise<Array>} Array of memories
     */
    async getAll(options = {}) {
        const memories = await this._getAllFromIndexedDB();

        // Apply filters
        let filtered = memories;

        if (options.query) {
            const query = options.query.toLowerCase();
            filtered = filtered.filter(m =>
                (m.name && m.name.toLowerCase().includes(query)) ||
                (m.role && m.role.toLowerCase().includes(query)) ||
                (m.anchor_value && m.anchor_value.toLowerCase().includes(query)) ||
                (m.note && m.note.toLowerCase().includes(query))
            );
        }

        if (options.anchor_type) {
            filtered = filtered.filter(m => m.anchor_type === options.anchor_type);
        }

        if (options.recent) {
            const daysAgo = new Date();
            daysAgo.setDate(daysAgo.getDate() - 7);
            filtered = filtered.filter(m => new Date(m.created_at) >= daysAgo);
        }

        // Sort by created_at descending
        filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

        return filtered;
    }

    /**
     * Get a single memory by ID
     * @param {number} id
     * @returns {Promise<Object|null>}
     */
    async get(id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const objectStore = transaction.objectStore(STORE_NAME);
            const request = objectStore.get(id);

            request.onsuccess = () => resolve(request.result || null);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Update a memory
     * @param {number} id
     * @param {Object} updates
     * @returns {Promise<Object>}
     */
    async update(id, updates) {
        const existing = await this.get(id);
        if (!existing) {
            throw new Error('Memory not found');
        }

        const updated = {
            ...existing,
            ...updates,
            id, // Preserve ID
            created_at: existing.created_at, // Preserve created_at
            updated_at: new Date().toISOString()
        };

        await this._putToIndexedDB(updated);

        // Try to sync to server if available
        if (this.serverAvailable) {
            try {
                await this._syncToServer('update', updated);
            } catch (error) {
                console.warn('Server sync failed, but updated locally:', error);
            }
        }

        return updated;
    }

    /**
     * Delete a memory
     * @param {number} id
     * @returns {Promise<void>}
     */
    async delete(id) {
        await this._deleteFromIndexedDB(id);

        // Try to sync to server if available
        if (this.serverAvailable) {
            try {
                await this._syncToServer('delete', { id });
            } catch (error) {
                console.warn('Server sync failed, but deleted locally:', error);
            }
        }
    }

    /**
     * Export all data as JSON
     * @returns {Promise<string>} JSON string
     */
    async exportJSON() {
        const memories = await this._getAllFromIndexedDB();
        return JSON.stringify(memories, null, 2);
    }

    /**
     * Import data from JSON
     * @param {string} jsonString
     * @returns {Promise<number>} Number of memories imported
     */
    async importJSON(jsonString) {
        try {
            const memories = JSON.parse(jsonString);
            if (!Array.isArray(memories)) {
                throw new Error('Invalid JSON: expected array');
            }

            let count = 0;
            for (const memory of memories) {
                // Remove id to let IndexedDB auto-generate new ones
                const { id, ...memoryWithoutId } = memory;
                await this.create(memoryWithoutId);
                count++;
            }

            return count;
        } catch (error) {
            throw new Error(`Import failed: ${error.message}`);
        }
    }

    /**
     * Clear all data
     * @returns {Promise<void>}
     */
    async clear() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const objectStore = transaction.objectStore(STORE_NAME);
            const request = objectStore.clear();

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    // Private helper methods

    async _addToIndexedDB(memory) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const objectStore = transaction.objectStore(STORE_NAME);
            const request = objectStore.add(memory);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async _putToIndexedDB(memory) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const objectStore = transaction.objectStore(STORE_NAME);
            const request = objectStore.put(memory);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async _deleteFromIndexedDB(id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const objectStore = transaction.objectStore(STORE_NAME);
            const request = objectStore.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    async _getAllFromIndexedDB() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const objectStore = transaction.objectStore(STORE_NAME);
            const request = objectStore.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async _syncToServer(operation, memory) {
        let url = `${SERVER_URL}/memories`;
        let method = 'GET';
        let body = null;

        switch (operation) {
            case 'create':
                method = 'POST';
                body = JSON.stringify(memory);
                break;
            case 'update':
                method = 'PUT';
                url = `${SERVER_URL}/memories/${memory.id}`;
                body = JSON.stringify(memory);
                break;
            case 'delete':
                method = 'DELETE';
                url = `${SERVER_URL}/memories/${memory.id}`;
                break;
        }

        const response = await fetch(url, {
            method,
            headers: body ? { 'Content-Type': 'application/json' } : {},
            body
        });

        if (!response.ok) {
            throw new Error(`Server responded with ${response.status}`);
        }

        return method === 'DELETE' ? null : await response.json();
    }
}

// Create singleton instance
const memoryStorage = new MemoryStorage();
