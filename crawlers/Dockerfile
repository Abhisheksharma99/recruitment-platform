# syntax=docker/dockerfile:1
# Optimized Dockerfile for Low-Resource GCP VM (900MB RAM, 1 CPU)
FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Set environment variables to reduce memory usage
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# Install system dependencies (minimal)
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first (for better caching)
COPY requirements.txt .

# Install Python dependencies with a persistent pip cache across builds
# (BuildKit cache mount — layer re-runs only when requirements.txt changes)
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install -r requirements.txt

# Copy application code
COPY . .

# Create non-root user for security
RUN useradd -m -u 1000 crawler && \
    chown -R crawler:crawler /app

USER crawler

# Expose ports for each service
# 5001: API Lead Generator
# 5002: JobSpy Service
# 5003: Simple JobSpy Service
# 5004: LinkedIn Crawler
EXPOSE 5001 5002 5003 5004

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD python -c "import requests; requests.get('http://localhost:5001/health')"

# Default command (can be overridden)
CMD ["python", "services/api_lead_generator.py"]
