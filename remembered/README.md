# Remembered

A minimal full-stack web app that lets you capture people you meet in seconds via voice or text, parse sentences into structured fields, and search later.

## Features

- **Natural Language Input**: Simply type or speak "Remember Jennifer, bus driver, at Yakima Memorial, send thank you"
- **Voice Input**: Uses Web Speech API for on-device speech-to-text
- **Smart Parsing**: Automatically extracts name, role, anchor type/value, and notes
- **Local-First Storage**: All data stored in IndexedDB, works fully offline
- **Optional Server Sync**: Scaffold for syncing with backend API
- **Search & Filter**: Real-time search and filtering by anchor type, recent memories
- **Export/Import**: Backup and restore your data as JSON
- **Keyboard Shortcuts**: Fast navigation with `/`, `r`, and `m` keys
- **Mobile-Friendly**: Responsive design works great on phones and tablets

## Project Structure

```
remembered/
├── backend/              # Python FastAPI backend
│   ├── main.py          # API server
│   ├── models.py        # SQLModel data models
│   └── requirements.txt # Python dependencies
├── frontend/            # Frontend application
│   ├── index.html       # Main HTML file
│   ├── static/
│   │   └── styles.css   # CSS styles
│   └── js/
│       ├── app.js       # Main application logic
│       ├── parser.js    # Natural language parser
│       └── storage.js   # IndexedDB wrapper
└── tests/               # Unit tests
    └── parser.test.js   # Parser tests
```

## Quick Start

### Frontend Only (No Server Required)

The app works fully offline with local storage only.

1. **Open the app**:
   ```bash
   cd remembered/frontend
   # Open index.html in your browser
   # Or use a simple HTTP server:
   python3 -m http.server 8080
   ```

2. **Visit**: http://localhost:8080

That's it! The app will store everything locally in your browser.

### Full Stack (With Backend)

If you want to enable server sync:

1. **Set up Python backend**:
   ```bash
   cd remembered/backend

   # Create virtual environment (optional but recommended)
   python3 -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate

   # Install dependencies
   pip install -r requirements.txt

   # Run the server
   python main.py
   ```

   The API will be available at http://localhost:8000

2. **Open the frontend**:
   ```bash
   cd remembered/frontend
   python3 -m http.server 8080
   ```

3. **Visit**: http://localhost:8080

The frontend will automatically detect and sync with the backend if available.

## Usage

### Basic Usage

1. **Remember someone**:
   - Type: "Remember Jennifer, bus driver, at Yakima Memorial, send thank you"
   - Or click the mic button and speak
   - Press Enter or click Save

2. **Search**:
   - Type in the search box to filter by name, role, anchor, or note
   - Use filters to narrow by anchor type or recent memories

3. **Edit/Delete**:
   - Click Edit on any memory card to update details
   - Click Delete to remove a memory (with confirmation)

### Input Patterns

The parser understands these patterns:

```
Remember [Name], [role], at [Place], [note]
Remember [Name], [role], from [Organization]
Remember [Name], [role], in [Group]
Remember [Name], [role], part of [Group]
Remember [Name], neighbor
```

#### Examples

- "Remember John Smith, security guard, from Acme Corp"
- "Remember Sarah, teacher, in book club, loves mystery novels"
- "Remember Tom, neighbor; ask about his dog"
- "Remember Aaron and Eva, parents, at Pine Elementary"

### Anchor Types

- **place**: Physical locations (detected with "at")
- **organization**: Companies, institutions (detected with "from")
- **group**: Teams, clubs, groups (detected with "in", "part of")
- **relation**: Relationships, social connections (detected with keywords like "neighbor", "class")
- **interest**: (can be set manually)

### Keyboard Shortcuts

- `/` - Focus search box
- `r` - Focus remember input
- `m` - Toggle microphone
- `Enter` - Save from remember input

### Export/Import

- **Export**: Click "Export JSON" to download all your memories
- **Import**: Click "Import JSON" to restore from a backup file

## API Endpoints

The backend provides these REST endpoints:

- `POST /memories` - Create a new memory
- `GET /memories?query=search` - List/search memories
- `GET /memories/{id}` - Get a specific memory
- `PUT /memories/{id}` - Update a memory
- `DELETE /memories/{id}` - Delete a memory

## Data Model

```typescript
Memory {
  id: number              // Auto-generated
  name: string            // Required
  role?: string           // Optional
  anchor_type?: string    // place | organization | relation | group | interest
  anchor_value?: string   // The actual anchor (e.g., "Yakima Memorial")
  note?: string           // Additional notes
  created_at: datetime    // Auto-generated
  updated_at: datetime    // Auto-updated
}
```

## Parser Logic

The parser is deterministic and unit-tested:

1. Removes "Remember " prefix (case-insensitive)
2. Splits on semicolon to extract notes
3. Finds prepositions (at, from, in, part of)
4. Extracts name (before first comma or preposition)
5. Extracts role (after name, before preposition)
6. Determines anchor_type based on preposition
7. Extracts anchor_value (after preposition)
8. Handles relation keywords (neighbor, class, etc.)

Run tests:
```bash
cd remembered
node tests/parser.test.js
```

## Browser Compatibility

- **IndexedDB**: All modern browsers
- **Web Speech API**: Chrome, Edge, Safari (limited support in Firefox)
- **Mobile**: Works on iOS Safari and Chrome Android

## Security Notes

- All data stored locally in browser (IndexedDB)
- No authentication required for local-only mode
- Backend scaffold has no auth (add your own for production)
- Use HTTPS in production for Web Speech API

## Development

### Adding Features

The app is modular:

- **Parser** (`frontend/js/parser.js`): Modify parsing rules
- **Storage** (`frontend/js/storage.js`): Add new storage methods
- **UI** (`frontend/js/app.js`): Add new UI interactions
- **API** (`backend/main.py`): Add new endpoints

### Testing

```bash
# Test the parser
node tests/parser.test.js

# Test the backend (you'll need to add tests)
pytest backend/tests/
```

## License

MIT

## Contributing

Contributions welcome! Please ensure:

1. Parser tests pass
2. Code is well-documented
3. Mobile responsiveness maintained
4. Works offline (local-first principle)

---

Built with:
- Frontend: Vanilla JavaScript, IndexedDB, Web Speech API
- Backend: FastAPI, SQLModel, SQLite
- No frameworks, minimal dependencies, fast and simple
