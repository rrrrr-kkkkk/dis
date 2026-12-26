"""Create a fresh local .env without overwriting existing secrets."""
from pathlib import Path
from secrets import token_urlsafe


def main():
    root = Path(__file__).resolve().parents[1]
    destination = root / ".env"
    if destination.exists():
        print(".env already exists; left unchanged.")
        return
    template = (root / ".env.example").read_text(encoding="utf-8")
    lines = []
    for line in template.splitlines():
        if line in {"LOCAL_API_TOKEN=", "JWT_SECRET="}:
            line += token_urlsafe(48)
        lines.append(line)
    with destination.open("x", encoding="utf-8") as stream:
        stream.write("\n".join(lines) + "\n")
    print("Created .env. Enter LOCAL_API_TOKEN in Lumi's Connect screen.")


if __name__ == "__main__":
    main()
