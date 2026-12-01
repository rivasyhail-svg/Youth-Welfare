"""Read a Google Forms response CSV and validate or import it into Neon."""
import argparse
import csv
import hashlib
import json
from collections import Counter
from datetime import datetime
from pathlib import Path
import subprocess
from zoneinfo import ZoneInfo

COLUMNS = [
    ("consent", "Consent / Privacy"),
    ("name", "Complete Name"),
    ("messenger", "Messenger / Facebook Name"),
    ("age", "Age"),
    ("birthday", "Birthday"),
    ("sex", "Sex"),
    ("address", "Complete Address"),
    ("phone", "Contact Number"),
    ("guardian", "Parent/Guardian Name"),
    ("guardianPhone", "Parent/Guardian Contact Number"),
    ("leader", "Cell Leader's Name"),
    ("schoolStatus", "What is your current Educational Status"),
    ("grade", "If In-School Youth What is your current grade/year level this A.Y 2026-2027?"),
    ("stopped", "For Out-of-School Youth When did you stop attending school?"),
    ("reasons", "For Out of School Youth What are the reasons why you stopped attending school?"),
    ("continueSchool", "For Out of School Youth Do you still want to continue your studies?"),
    ("churchInvite", "Do you remember the date when you were invited to church? If yes, please write it below."),
    ("lcsolEnrolled", "Are you currently enrolled in LCSOL process?"),
    ("lcsolStatus", "What is your current LCSOL level/status?"),
]
SOURCE_ZONE = ZoneInfo("Asia/Kuching")


def timestamp(value):
    for pattern in ("%m/%d/%Y %H:%M:%S", "%m/%d/%Y %I:%M:%S %p", "%m/%d/%Y %H:%M", "%m/%d/%Y %I:%M %p"):
        try:
            return datetime.strptime(value, pattern).replace(tzinfo=SOURCE_ZONE).isoformat()
        except ValueError:
            pass
    raise ValueError("unrecognized submission timestamp")


def read_rows(path):
    records = []
    occurrences = Counter()
    skipped = 0
    with path.open(encoding="utf-8-sig", newline="") as source:
        rows = csv.reader(source)
        headers = [" ".join(header.split()) for header in next(rows, [])]
        expected = ["Timestamp", *(label for _, label in COLUMNS)]
        if any(headers.count(header) != 1 for header in expected):
            raise ValueError("the CSV is missing an expected header or contains duplicate headers")
        positions = [headers.index(header) for header in expected]
        for row_number, row in enumerate(rows, 2):
            if not any(value.strip() for value in row):
                continue
            values = [(row[index] if index < len(row) else "").strip() for index in positions]
            consent = " ".join(values[1].casefold().split()).replace("–", "-")
            if consent != "i agree that lcf lifegen - central youth welfare may collect and use my answers for youth welfare and follow-up purposes.":
                skipped += 1
                continue
            try:
                submitted_at = timestamp(values[0])
            except ValueError as error:
                raise ValueError(f"CSV row {row_number}: {error}") from None
            answers = {
                key: ([item.strip() for item in value.split(",") if item.strip()]
                      if key == "reasons" else [value] if value else [])
                for (key, _), value in zip(COLUMNS, values[1:])
            }
            canonical = json.dumps([submitted_at, answers], ensure_ascii=False, sort_keys=True)
            digest = hashlib.sha256(canonical.encode()).hexdigest()
            occurrences[digest] += 1
            records.append({"sourceKey": f"{digest}:{occurrences[digest]}",
                            "submittedAt": submitted_at, "answers": answers})
    return records, skipped


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("csv", type=Path)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    try:
        records, skipped = read_rows(args.csv)
    except (OSError, UnicodeError, csv.Error, ValueError) as error:
        parser.exit(1, f"Import stopped: {error}\n")
    print(f"Validated {len(records)} rows. Skipped {skipped} without recorded consent.", flush=True)
    if args.apply and records:
        script = Path(__file__).with_name("insert-google-forms.mjs")
        subprocess.run(["node", str(script)], input=json.dumps(records, ensure_ascii=False),
                       text=True, check=True)


if __name__ == "__main__":
    main()
