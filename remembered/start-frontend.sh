#!/bin/bash
# Start the frontend development server

cd "$(dirname "$0")/frontend"

echo "Starting Remembered frontend server..."
echo "Frontend available at http://localhost:8080"
echo "Press Ctrl+C to stop"
echo ""
python3 -m http.server 8080
