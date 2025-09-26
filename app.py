import subprocess
import sys
import os

def run_backend():
    return subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "backend.api:app", "--reload", "--port", "8000"]
    )

def run_frontend():
    # Open index.html in default browser
    index_file = os.path.abspath("frontend/index.html")
    if os.path.exists(index_file):
        if sys.platform == "win32":
            os.startfile(index_file)
        elif sys.platform == "darwin":
            subprocess.Popen(["open", index_file])
        else:
            subprocess.Popen(["xdg-open", index_file])
    else:
        print("⚠️ frontend/index.html not found!")

if __name__ == "__main__":
    print("🚀 Starting Automated Timetable Generator...")
    backend = run_backend()
    run_frontend()
    backend.wait()
