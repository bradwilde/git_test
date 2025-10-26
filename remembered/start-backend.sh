#!/bin/bash
# Start the FastAPI backend server

cd "$(dirname "$0")/backend"

echo "Starting Remembered backend server..."
echo "Installing dependencies if needed..."

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install dependencies
pip install -q -r requirements.txt

# Start the server
echo ""
echo "Backend server starting at http://localhost:8000"
echo "Press Ctrl+C to stop"
echo ""
python main.py
