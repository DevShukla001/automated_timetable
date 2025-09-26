import random
import os
import pandas as pd

# Global variable to store last generated timetable
last_timetable = []

# ============================================================
# Generate timetable
# ============================================================
def generate_timetable(subjects):
    global last_timetable

    timetable = []
    days = 5   # Monday to Friday
    periods_per_day = 6
    rooms = ["Room101", "Room102", "Room103"]

    day_index, period = 0, 1

    for subject in subjects:
        for _ in range(subject["hours"]):
            timetable.append({
                "subject": subject["name"],
                "teacher": subject["teacher"],
                "day_index": day_index,
                "period": period,
                "room": random.choice(rooms)
            })

            period += 1
            if period > periods_per_day:
                period = 1
                day_index = (day_index + 1) % days

    last_timetable = timetable
    return timetable

# ============================================================
# Save timetable to Excel
# ============================================================
def save_to_excel(timetable):
    if not timetable:
        return None

    df = pd.DataFrame(timetable)
    os.makedirs("output", exist_ok=True)
    file_path = os.path.join("output", "timetable.xlsx")
    df.to_excel(file_path, index=False)

    return file_path
