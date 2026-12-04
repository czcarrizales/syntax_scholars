
from fastapi.testclient import TestClient
import pymupdf

from main import app


client = TestClient(app)


def make_pdf(page_count=1):
    """Generate a valid PDF for testing."""
    document = pymupdf.open()

    try:
        for i in range(page_count):
            page = document.new_page()
            page.insert_text(
                (72, 72),
                f"Test page {i + 1}"
            )

        return document.tobytes()
    finally:
        document.close()


def upload(filename, contents, content_type="application/pdf"):
    """Submit a test file to the upload endpoint."""
    return client.post(
        "/api/upload",
        files={
            "file": (filename, contents, content_type)
        }
    )


def test_single_page_pdf():
    response = upload("one.pdf", make_pdf())

    assert response.status_code == 200

    data = response.json()
    assert data["title"] == "one.pdf"
    assert data["page_count"] == 1
    assert len(data["pages"]) == 1
    assert "Test page 1" in data["pages"][0]["text"]


def test_multi_page_pdf():
    response = upload("three.pdf", make_pdf(3))

    assert response.status_code == 200

    data = response.json()
    assert data["page_count"] == 3
    assert [page["page"] for page in data["pages"]] == [1, 2, 3]


def test_unsupported_file():
    response = upload(
        "notes.txt",
        b"hello",
        "text/plain"
    )

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "Only PDF files are supported."
    )


def test_empty_file():
    response = upload("empty.pdf", b"")

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "The uploaded file is empty."
    )


def test_corrupted_pdf():
    response = upload(
        "damaged.pdf",
        b"not actually a PDF"
    )

    assert response.status_code == 400
    assert "Could not open the PDF" in (
        response.json()["detail"]
    )


def test_password_protected_pdf():
    document = pymupdf.open()

    try:
        document.new_page().insert_text(
            (72, 72),
            "Hidden"
        )

        locked_pdf = document.tobytes(
            encryption=pymupdf.PDF_ENCRYPT_AES_256,
            owner_pw="owner",
            user_pw="secret"
        )
    finally:
        document.close()

    response = upload("locked.pdf", locked_pdf)

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "Password-protected PDFs are not supported."
    )


def test_fallback_preserves_bookmarks_and_source_pages():
    with pymupdf.open() as document:
        document.new_page().insert_text((72, 72), "First short page")
        document.new_page()
        document.new_page().insert_text((72, 72), "Third short page")
        document.set_toc([[1, "First", 1], [1, "Skipped", 2], [1, "Third", 3]])
        contents = document.tobytes()

    response = upload("short-book.pdf", contents)
    assert response.status_code == 200
    data = response.json()
    assert data["page_count"] == 2
    assert [page["source_page"] for page in data["pages"]] == [1, 3]
    assert [page["page"] for page in data["pages"]] == [1, 2]
    assert "First short page" in data["pages"][0]["text"]
    assert "Third short page" in data["pages"][1]["text"]
    assert [entry["page"] for entry in data["table_of_contents"]] == [1, 2, 2]


def test_structured_output_does_not_trigger_fallback(monkeypatch):
    # A successful structured parse must retain its existing filtering.
    monkeypatch.setattr(
        "parser.parse_pdf",
        lambda params, path: {
            "title": "temporary.pdf",
            "page_count": 2,
            "pages": [
                {"page": 1, "text": "Structured paragraph."},
                {"page": 2, "text": ""},
            ],
        },
    )
    response = upload("two.pdf", make_pdf(2))
    assert response.status_code == 200
    data = response.json()
    assert data["page_count"] == 1
    assert data["pages"] == [
        {"page": 1, "source_page": 1, "text": "Structured paragraph."}
    ]


def test_blank_pdf():
    with pymupdf.open() as document:
        document.new_page()
        contents = document.tobytes()

    response = upload("blank.pdf", contents)
    assert response.status_code == 422
    assert "No readable text was found" in response.json()["detail"]


def test_image_only_pdf():
    with pymupdf.open() as original:
        page = original.new_page()
        page.insert_text((72, 72), "This text will become an image.")
        image = page.get_pixmap().tobytes("png")
    with pymupdf.open() as document:
        page = document.new_page()
        page.insert_image(page.rect, stream=image)
        contents = document.tobytes()

    response = upload("scan.pdf", contents)
    assert response.status_code == 422
    assert "No readable text was found" in response.json()["detail"]


def test_parser_error_is_reported_without_internal_details(monkeypatch):
    def fail_parser(*args):
        raise RuntimeError("Internal parser failure")

    monkeypatch.setattr("main.parse_uploaded_pdf", fail_parser)
    response = upload("one.pdf", make_pdf())
    assert response.status_code == 500
    assert response.json()["detail"] == "Could not process the PDF. Please try another file."
