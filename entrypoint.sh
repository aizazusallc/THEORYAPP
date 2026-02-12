#!/bin/bash

# Start backend server
cd /app/backend
python3 server.py &

# Start frontend
cd /app/frontend
npm start
