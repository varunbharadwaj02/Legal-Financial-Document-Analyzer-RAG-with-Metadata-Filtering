# Changelog

## v1.0

This first release makes the analyzer available under the MIT License.

- Index UTF-8 text and text PDFs, then retrieve sentence windows by company, document type, year and quarter.
- Return evidence with file names, page numbers, quotations and surrounding text. Check optional Ollama quotations against their cited windows.
- Run the offline demo with `python demo.py`. It checks two conflicting quarterly filings and one contract in a temporary index.
- Run the test suite on Windows and Linux through GitHub Actions, with a separate integration job for Chroma and LlamaIndex.

### Before upgrading

The default index is append-only for document revisions. Build a fresh index when changing the parser or replacing a corpus. Keep the encoder consistent between ingestion and search. The demo leaves existing indexes untouched.
