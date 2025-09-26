# backend/solver.py
import time
import random
from collections import defaultdict

def build_variables(subjects):
    """
    subjects: dict code -> {'code':..., 'name':..., 'hours':int, 'eligible_teachers':[...]}
    returns list of variable ids like 'MATH_0','MATH_1',...
    """
    variables = []
    for code, info in subjects.items():
        hours = int(info.get("hours") or info.get("periods_per_week") or 0)
        for i in range(hours):
            variables.append(f"{code}_{i}")
    return variables

def build_domains(variables, subjects, classrooms, timeslots):
    """
    domains[var] -> list of (day, period, room, teacher_id)
    """
    domains = {}
    for var in variables:
        subj_code = var.split("_")[0]
        subj = subjects.get(subj_code, {})
        eligible = subj.get("eligible_teachers") or ([] if subj.get("teacher") is None else [subj.get("teacher")])
        choices = []
        for (day, period) in timeslots:
            for room in classrooms:
                for teacher in eligible:
                    choices.append((day, period, room, teacher))
        domains[var] = choices
    return domains

def _consistent(value, assignment):
    """Hard constraints:
       - At same (day,period): room must be unique, teacher must be unique.
    """
    day, period, room, teacher = value
    for other in assignment.values():
        od, op, oroom, oteacher = other
        if od == day and op == period:
            if oroom == room or oteacher == teacher:
                return False
    return True

def _select_var_MRV(domains, assignment):
    unassigned = [v for v in domains.keys() if v not in assignment]
    if not unassigned:
        return None
    return min(unassigned, key=lambda v: len(domains[v]))

def _order_domain(domain_list):
    # simple random order; later replace with LCV if you want
    d = domain_list[:]
    random.shuffle(d)
    return d

def backtracking_search(variables, domains, timeout_seconds=30):
    """
    returns (solution dict or None, counters dict)
    solution: var -> (day,period,room,teacher)
    """
    counters = {"nodes": 0, "backtracks": 0}
    start = time.time()
    assignment = {}

    def recurse():
        if time.time() - start > timeout_seconds:
            return None
        if len(assignment) == len(variables):
            return dict(assignment)
        counters["nodes"] += 1
        var = _select_var_MRV(domains, assignment)
        if var is None:
            return dict(assignment)
        for val in _order_domain(domains[var]):
            if not _consistent(val, assignment):
                continue
            assignment[var] = val
            res = recurse()
            if res is not None:
                return res
            counters["backtracks"] += 1
            del assignment[var]
        return None

    sol = recurse()
    return sol, counters
