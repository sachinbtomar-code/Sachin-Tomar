# Driving Licence Field Extractor — Demo

Extracts **name, surname, and address** (plus DL number, DOB, validity) from an
uploaded Indian **Driving Licence** image, using an Indian KYC vendor's OCR API.

This is a standalone demo of the integration pattern. It runs against a real
vendor when you give it credentials, and otherwise uses a built-in mock so you
can see the whole flow immediately.

## Quick start (no credentials needed)

```bash
python3 dl_extract.py --mock
```

Output:

```json
{
  "full_name": "Rahul Kumar Sharma",
  "first_name": "Rahul Kumar",
  "surname": "Sharma",
  "address": "H.No. 42, MG Road, Sector 15, Gurugram, Haryana - 122001",
  "dl_number": "HR-0619850034761",
  "date_of_birth": "1985-06-19",
  "valid_till": "2035-06-18"
}
```

## Real vendor call

The script reads config from environment variables (so no secrets live in code).
It follows the common "POST a base64 image → get JSON fields" shape used by
IDfy, HyperVerge, Signzy, Cashfree, etc.

```bash
export KYC_VENDOR=idfy
export KYC_API_URL="https://eve.idfy.com/v3/tasks/sync/extract/ind_driving_license"
export KYC_API_KEY="your-api-key"
export KYC_ACCOUNT_ID="your-account-id"

python3 dl_extract.py --image /path/to/dl.jpg
```

Add `--raw` to also print the vendor's original JSON response.

## How it works

```
Upload DL image → base64 → POST to KYC vendor OCR endpoint
   → normalise vendor JSON into { full_name, surname, address, ... }
   → (in a real app) show to user for confirmation → save
```

- `call_vendor()` — sends the image and returns the vendor's JSON.
- `normalise_vendor_payload()` — maps each vendor's differing field names onto
  a single `LicenceFields` object (extend the alias lists for your vendor).
- `split_name()` — best-effort split of a one-line name into first name + surname.

## Notes & compliance

- **OCR is never 100%.** Always show the extracted fields to the user for
  confirmation/correction before saving.
- **Sensitive data.** IDs are sensitive personal data under the DPDP Act 2023 —
  collect consent, encrypt at rest, and store only what you need.
- Extending to Aadhaar/PAN/Voter ID is mostly a matter of pointing at the
  vendor's corresponding document endpoint and adding field aliases. For
  **Aadhaar**, remember the UIDAI requirement to mask the first 8 digits.

## Requirements

Standard library only (Python 3.10+). Nothing to install.
