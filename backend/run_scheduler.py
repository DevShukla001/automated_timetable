# backend/run_scheduler.py
from collections import defaultdict
from backend.utils import gen_timeslots, save_solution_to_excel
from pathlib import Path

def main(subjects_input,
         classrooms=None,
         num_days=5,
         periods_per_day=6,
         timeout=30,
         output_file=None):
    """
    subjects_input: list of {"name":..., "teacher":..., "hours":int}
    classrooms: list of room names (optional)
    returns dict { status, timetable, metrics, file }
    """

    # normalize inputs
    if not isinstance(subjects_input, list):
        return {"status": "error", "message": "subjects_input must be a list"}

    classrooms = classrooms or ["Room101", "Room102", "LabA"]

    # build timeslots as list of (day_index, period_index)
    timeslots = gen_timeslots(num_days=num_days, periods_per_day=periods_per_day)
    if len(timeslots) == 0:
        return {"status": "error", "message": "No timeslots (num_days or periods_per_day invalid)"}

    # create occurrences list: each subject appears 'hours' times
    occurrences = []
    for s in subjects_input:
        name = s.get("name") or "SUB"
        teacher = s.get("teacher") or "T_UNKNOWN"
        hours = int(s.get("hours") or 0)
        for _ in range(hours):
            occurrences.append({"subject": name, "teacher": teacher})

    if len(occurrences) == 0:
        return {"status": "error", "message": "No subject occurrences (hours are zero?)"}

    # assignment algorithm: greedy round-robin placing, ensuring no teacher/room clash
    teacher_busy = defaultdict(set)   # teacher -> set of timeslot tuples
    room_busy = defaultdict(set)      # timeslot tuple -> set of rooms
    solution = []  # list of assignments: dicts

    ts_count = len(timeslots)
    start_index = 0

    for occ_idx, occ in enumerate(occurrences):
        assigned = False
        # try all timeslots (simple greedy)
        for offset in range(ts_count):
            idx = (start_index + occ_idx + offset) % ts_count
            day, period = timeslots[idx]
            ts_key = (day, period)
            # teacher conflict?
            if ts_key in teacher_busy[occ["teacher"]]:
                continue
            # find a free room at this timeslot
            assigned_room = None
            for room in classrooms:
                if room not in room_busy[ts_key]:
                    assigned_room = room
                    break
            if not assigned_room:
                continue
            # assign
            teacher_busy[occ["teacher"]].add(ts_key)
            room_busy[ts_key].add(assigned_room)
            solution.append({
                "subject": occ["subject"],
                "teacher": occ["teacher"],
                "day_index": int(day),
                "period": int(period) + 1,   # make period 1-based
                "room": assigned_room
            })
            assigned = True
            break
        if not assigned:
            # failed to place this occurrence
            return {"status": "error", "message": "Could not place all classes — increase rooms/timeslots or reduce hours."}

    # Sort solution by day, period
    solution.sort(key=lambda r: (r["day_index"], r["period"]))

    # Save to Excel if requested
    out_path = None
    if output_file:
        # ensure output dir exists
        Path(output_file).parent.mkdir(parents=True, exist_ok=True)
        # create day names
        day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][:num_days]
        out_path = save_solution_to_excel(solution, day_names, periods_per_day, output_file)

    return {"status": "success", "timetable": solution, "metrics": {"occurrences": len(occurrences)}, "file": out_path}
