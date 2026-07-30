#!/usr/bin/env python3
"""
Driving Licence field extractor — demo.

Uploads an Indian Driving Licence image to a KYC vendor's OCR endpoint and
extracts the holder's name, surname and address into structured JSON.

This is a DEMO. It talks to a real vendor when you provide credentials, and
otherwise falls back to a built-in mock so you can see the full flow without
signing up for anything.

Supported vendors (OCR / "extract from image" style APIs):
  - IDfy            (https://www.idfy.com/)
  - HyperVerge      (https://hyperverge.co/)
  - Signzy          (https://signzy.com/)
  - Cashfree        (https://www.cashfree.com/verification-suite/)
Every one of them exposes the same shape: POST an image, get back a JSON of
recognised fields. We normalise that JSON into a single result object.

Usage:
    # Mock mode (no credentials needed) — great for testing the flow:
    python3 dl_extract.py --image sample.jpg --mock

    # Real vendor call:
    export KYC_VENDOR=idfy
    export KYC_API_URL="https://eve.idfy.com/v3/tasks/sync/extract/ind_driving_license"
    export KYC_API_KEY="your-api-key"
    export KYC_ACCOUNT_ID="your-account-id"
    python3 dl_extract.py --image /path/to/dl.jpg
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import sys
from dataclasses import dataclass, asdict
from typing import Any


# --------------------------------------------------------------------------- #
# Result model
# --------------------------------------------------------------------------- #
@dataclass
class LicenceFields:
    """Normalised fields we care about, regardless of vendor."""
    full_name: str = ""
    first_name: str = ""
    surname: str = ""
    address: str = ""
    dl_number: str = ""
    date_of_birth: str = ""
    valid_till: str = ""
    raw_vendor_response: dict | None = None

    def to_json(self) -> str:
        d = asdict(self)
        # keep the raw payload out of the "clean" view unless asked for
        d.pop("raw_vendor_response", None)
        return json.dumps(d, indent=2, ensure_ascii=False)


# --------------------------------------------------------------------------- #
# Field parsing helpers
# --------------------------------------------------------------------------- #
def split_name(full_name: str) -> tuple[str, str]:
    """
    Best-effort split of a full name into (first_name, surname).

    Indian DLs usually print the full name on one line. We treat the last
    token as the surname and everything before it as the given name(s).
    Always surfaced to the user for confirmation — never trust this blindly.
    """
    parts = [p for p in full_name.strip().split() if p]
    if not parts:
        return "", ""
    if len(parts) == 1:
        return parts[0], ""
    return " ".join(parts[:-1]), parts[-1]


def normalise_vendor_payload(payload: dict[str, Any]) -> LicenceFields:
    """
    Map a vendor's field names onto our LicenceFields.

    Different vendors label fields differently, so we look under a set of
    known aliases for each field. Extend the alias lists as needed.
    """
    # Vendors commonly nest the extracted fields; dig them out.
    src = (
        payload.get("result", {}).get("extraction_output")
        or payload.get("result")
        or payload.get("data")
        or payload
    )

    def pick(*keys: str) -> str:
        for k in keys:
            v = src.get(k)
            if v:
                return str(v).strip()
        return ""

    full_name = pick("name", "full_name", "name_on_card", "holder_name")
    first_name = pick("first_name", "given_name")
    surname = pick("last_name", "surname", "family_name")

    if full_name and not (first_name or surname):
        first_name, surname = split_name(full_name)
    elif not full_name and (first_name or surname):
        full_name = f"{first_name} {surname}".strip()

    return LicenceFields(
        full_name=full_name,
        first_name=first_name,
        surname=surname,
        address=pick("address", "permanent_address", "current_address", "addr"),
        dl_number=pick("id_number", "dl_number", "license_number", "dlNumber"),
        date_of_birth=pick("dob", "date_of_birth"),
        valid_till=pick("valid_till", "validity", "doe", "date_of_expiry"),
        raw_vendor_response=payload,
    )


# --------------------------------------------------------------------------- #
# Vendor call
# --------------------------------------------------------------------------- #
def call_vendor(image_path: str) -> dict[str, Any]:
    """
    POST the licence image to the configured KYC vendor and return its JSON.

    Config comes from env vars so no secrets live in the code:
      KYC_API_URL, KYC_API_KEY, KYC_ACCOUNT_ID, KYC_VENDOR
    """
    import urllib.request
    import urllib.error

    api_url = os.environ.get("KYC_API_URL")
    api_key = os.environ.get("KYC_API_KEY")
    account_id = os.environ.get("KYC_ACCOUNT_ID", "")
    vendor = os.environ.get("KYC_VENDOR", "generic")

    if not api_url or not api_key:
        raise RuntimeError(
            "Missing KYC_API_URL / KYC_API_KEY. "
            "Set them for a real call, or pass --mock to try the demo."
        )

    with open(image_path, "rb") as fh:
        image_b64 = base64.b64encode(fh.read()).decode("ascii")

    # Body shape follows the common "document + base64 image" convention.
    body = json.dumps(
        {
            "task_id": "demo-dl-extract",
            "group_id": "demo",
            "data": {"document1": image_b64, "doc_type": "ind_driving_license"},
        }
    ).encode("utf-8")

    headers = {
        "Content-Type": "application/json",
        "api-key": api_key,
        "account-id": account_id,
        "Authorization": f"Bearer {api_key}",  # some vendors use this instead
    }

    req = urllib.request.Request(api_url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")
        raise RuntimeError(f"Vendor returned HTTP {e.code}: {detail}") from e
    except urllib.error.URLError as e:
        raise RuntimeError(f"Could not reach vendor at {api_url}: {e.reason}") from e


def mock_vendor_response() -> dict[str, Any]:
    """A representative KYC-vendor OCR payload for an Indian Driving Licence."""
    return {
        "status": "completed",
        "result": {
            "extraction_output": {
                "name": "Rahul Kumar Sharma",
                "address": "H.No. 42, MG Road, Sector 15, Gurugram, Haryana - 122001",
                "id_number": "HR-0619850034761",
                "dob": "1985-06-19",
                "valid_till": "2035-06-18",
                "doc_type": "ind_driving_license",
            }
        },
    }


# --------------------------------------------------------------------------- #
# CLI
# --------------------------------------------------------------------------- #
def main() -> int:
    ap = argparse.ArgumentParser(description="Extract fields from a Driving Licence image.")
    ap.add_argument("--image", help="Path to the Driving Licence image (jpg/png/pdf).")
    ap.add_argument("--mock", action="store_true",
                    help="Use a built-in mock response instead of calling a vendor.")
    ap.add_argument("--raw", action="store_true",
                    help="Also print the raw vendor JSON.")
    args = ap.parse_args()

    if args.mock:
        payload = mock_vendor_response()
        print("[mock mode] using built-in sample response\n", file=sys.stderr)
    else:
        if not args.image:
            ap.error("--image is required for a real vendor call (or pass --mock).")
        if not os.path.isfile(args.image):
            print(f"error: image not found: {args.image}", file=sys.stderr)
            return 2
        try:
            payload = call_vendor(args.image)
        except RuntimeError as e:
            print(f"error: {e}", file=sys.stderr)
            return 1

    fields = normalise_vendor_payload(payload)

    print("Extracted fields:")
    print(fields.to_json())

    if args.raw:
        print("\nRaw vendor response:")
        print(json.dumps(payload, indent=2, ensure_ascii=False))

    # Reminder: OCR is never 100%. In a real app, show these to the user for
    # confirmation/correction before saving.
    print("\n(!) Confirm these fields with the user before saving.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
