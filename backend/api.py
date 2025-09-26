# backend/api.py
from fastapi import FastAPI, Body, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any
import random
import os
import json

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # dev only
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "..", "output")
os.makedirs(OUTPUT_DIR, exist_ok=True)
PERSIST_FILE = os.path.join(OUTPUT_DIR, "timetable.json")


# Models
class Subject(BaseModel):
    name: str
    teacher: str
    hours: int

class TimetableRequest(BaseModel):
    subjects: List[Subject]


# Helpers: persist/load timetable
def save_timetable_json(timetable: List[Dict[str, Any]]):
    with open(PERSIST_FILE, "w", encoding="utf-8") as f:
        json.dump(timetable, f, indent=2)
    return PERSIST_FILE

def load_timetable_json() -> List[Dict[str, Any]]:
    if not os.path.exists(PERSIST_FILE):
        return []
    with open(PERSIST_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


# Endpoint: generate timetable (random distribution)
@app.post("/generate_timetable")
def generate_timetable(req: TimetableRequest):
    days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
    periods_per_day = 6

    # expand subject slots
    slots = []
    for subj in req.subjects:
        slots.extend([{"subject": subj.name, "teacher": subj.teacher}] * subj.hours)

    random.shuffle(slots)

    timetable = []
    idx = 0
    for d in range(len(days)):
        day_periods = []
        for p in range(periods_per_day):
            if idx < len(slots):
                s = slots[idx]; idx += 1
                day_periods.append({
                    "subject": s["subject"],
                    "teacher": s["teacher"],
                    "room": f"Room-{random.randint(100,199)}"
                })
            else:
                day_periods.append({"subject": "Free", "teacher": "-", "room": "-"})
        timetable.append({"day": days[d], "periods": day_periods})

    # persist
    save_timetable_json(timetable)
    return {"status": "success", "timetable": timetable}


# Endpoint: get current timetable
@app.get("/get_timetable")
def get_timetable():
    timetable = load_timetable_json()
    if not timetable:
        raise HTTPException(status_code=404, detail="No timetable found. Generate one first.")
    return {"status": "success", "timetable": timetable}


# Endpoint: update a single cell (day index, period index)
@app.post("/update_timetable")
def update_timetable(
    day_index: int = Body(..., embed=True),
    period_index: int = Body(..., embed=True),
    new_subject: str = Body(..., embed=True),
    new_teacher: str = Body(..., embed=True),
    new_room: str = Body(..., embed=True),
):
    timetable = load_timetable_json()
    if not timetable:
        raise HTTPException(status_code=404, detail="No timetable found to update.")

    if day_index < 0 or day_index >= len(timetable):
        raise HTTPException(status_code=400, detail="Invalid day_index")
    if period_index < 0 or period_index >= len(timetable[day_index]["periods"]):
        raise HTTPException(status_code=400, detail="Invalid period_index")

    timetable[day_index]["periods"][period_index] = {
        "subject": new_subject,
        "teacher": new_teacher,
        "room": new_room
    }

    save_timetable_json(timetable)
    return {"status": "success", "timetable": timetable}
