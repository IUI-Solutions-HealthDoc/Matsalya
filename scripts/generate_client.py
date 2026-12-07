#!/usr/bin/env python3
"""Cross-platform OpenAPI schema and TypeScript API client generator.

Guarantees:
1. Clean UTF-8 without Byte Order Mark (BOM).
2. Strict LF ('\\n') line endings across Windows, macOS, and Linux CI.
3. Automatically regenerates TypeScript definitions in packages/api-client.
4. Auto-detects local virtualenv if present (so 'npm run generate-client' works seamlessly).
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
API_DIR = REPO_ROOT / "apps" / "api"
CLIENT_DIR = REPO_ROOT / "packages" / "api-client"
OPENAPI_JSON = CLIENT_DIR / "openapi.json"
SCHEMA_D_TS = CLIENT_DIR / "src" / "schema.d.ts"


def ensure_correct_python() -> None:
    """If running outside the local venv, re-exec using apps/api/.venv if available."""
    venv_win = API_DIR / ".venv" / "Scripts" / "python.exe"
    venv_unix = API_DIR / ".venv" / "bin" / "python"
    target_py = venv_win if sys.platform == "win32" else venv_unix

    if target_py.exists():
        try:
            current_exe = Path(sys.executable).resolve()
            target_resolved = target_py.resolve()
            if current_exe != target_resolved:
                # Re-exec with target venv python
                res = subprocess.run([str(target_py), str(__file__)] + sys.argv[1:])
                sys.exit(res.returncode)
        except Exception:
            pass


def generate_openapi_json() -> None:
    """Import FastAPI app and write openapi.json directly as bytes without shell redirection."""
    sys.path.insert(0, str(API_DIR))
    os.chdir(API_DIR)
    os.environ.setdefault("ENVIRONMENT", "development")

    from app.main import app

    print("[1/2] Generating OpenAPI schema from FastAPI...")
    schema = app.openapi()

    # Strictly serialize with UTF-8, no BOM, and LF line endings
    content = json.dumps(schema, indent=2) + "\n"
    OPENAPI_JSON.write_bytes(content.encode("utf-8"))
    print(f"      Saved {OPENAPI_JSON.relative_to(REPO_ROOT)} ({len(content)} bytes)")


def generate_typescript_client() -> None:
    """Run openapi-typescript to update schema.d.ts."""
    print("[2/2] Generating TypeScript types with openapi-typescript...")

    npm_cmd = "npm.cmd" if sys.platform == "win32" else "npm"
    npx_cmd = "npx.cmd" if sys.platform == "win32" else "npx"

    # Try local package script first
    res = subprocess.run(
        [npm_cmd, "run", "generate"],
        cwd=str(CLIENT_DIR),
        capture_output=True,
        text=True,
    )

    if res.returncode != 0:
        # Fall back to npx
        res = subprocess.run(
            [npx_cmd, "openapi-typescript", "openapi.json", "-o", "src/schema.d.ts"],
            cwd=str(CLIENT_DIR),
            capture_output=True,
            text=True,
        )

    if res.returncode != 0:
        print(res.stdout)
        print(res.stderr, file=sys.stderr)
        raise RuntimeError(f"openapi-typescript failed with exit code {res.returncode}")

    print(f"      Saved {SCHEMA_D_TS.relative_to(REPO_ROOT)}")


def main() -> None:
    ensure_correct_python()
    try:
        generate_openapi_json()
        generate_typescript_client()
        print("\nAll API client definitions are in sync with zero drift.")
    except Exception as exc:
        print(f"Error generating API client: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
