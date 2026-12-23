"""Read a single trusted demonstration PDF from stdin. Return one JSON result."""
import io
import json
import math
import os
import subprocess
import sys

try:
    import pypdfium2 as pdf
    from PIL import Image
except ImportError:
    sys.exit(3)


def ocr(page):
    width, height = page.get_size()
    if not all(math.isfinite(n) and 0 < n < 20000 for n in (width, height)):
        return "", "unsupported-size"
    scale = min(3, 2800 / max(width, height))
    image = page.render(scale=scale).to_pil()
    data = io.BytesIO()
    image.save(data, format="PNG")
    try:
        result = subprocess.run(
            [os.environ.get("VS_TESSERACT") or "tesseract", "stdin", "stdout", "-l", "eng+tel"],
            input=data.getvalue(), capture_output=True, timeout=15, check=True,
        )
        return result.stdout.decode("utf-8").strip(), "ocr"
    except FileNotFoundError:
        return "", "ocr-unavailable"
    except (subprocess.SubprocessError, OSError):
        return "", "ocr-failed"


def extract(data, force=False):
    document = pdf.PdfDocument(data)
    pages = []
    total = len(document)
    for index in range(min(total, 40)):
        page = document[index]
        try:
            native = page.get_textpage().get_text_bounded().strip()
            text, method = native, "text"
            if force or sum(ch.isalnum() for ch in native) < 16:
                scan, method = ocr(page)
                text = scan or native
                if not scan and native:
                    method = "native-fallback"
            pages.append({"number": index + 1, "text": text[:12000],
                          "method": method, "truncated": len(text) > 12000})
        except Exception:
            pages.append({"number": index + 1, "text": "", "method": "failed"})
        finally:
            page.close()
    document.close()
    return {"total": total, "pages": pages}


if __name__ == "__main__":
    try:
        print(json.dumps(extract(sys.stdin.buffer.read(), "--scan" in sys.argv)))
    except Exception:
        sys.exit(4)
