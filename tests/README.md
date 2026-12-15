# CivicSolu Playwright & Python Test Suite

Automated end-to-end (E2E) and API smoke tests using **Python + Playwright + pytest + pytest-html**. Every run automatically generates a self-contained HTML report at `reports/report.html` with failure screenshots embedded.

## 1. Install Dependencies
From `tests/`:
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
playwright install chromium
```

## 2. Configure URLs & Optional Credentials
Copy `.env.example` to `.env` if you want to customize server URLs or run authenticated flows:
```powershell
Copy-Item .env.example .env
```

Default URLs:
- Backend API: `http://127.0.0.1:8000`
- Main Website (admin portal): `http://localhost:5174`
- Mobile App (web preview): `http://localhost:5173`

## 3. Run Tests & Generate HTML Report
Run the full suite:
```powershell
pytest
```

Run a specific suite:
```powershell
pytest -m api
pytest -m web
pytest -m mobile
pytest --headed -m web
```

Open the generated report:
```powershell
Start-Process .\reports\report.html
```
