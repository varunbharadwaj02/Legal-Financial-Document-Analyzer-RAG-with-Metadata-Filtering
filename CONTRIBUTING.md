# Contributing

Run `python demo.py` and `python -m unittest -v` from the repository root with Python 3.11 or 3.12. The demo builds a temporary SQLite index and checks three citations. Tests for optional integrations skip when their packages are absent.

## Reproduce a retrieval problem

Open an issue with the command, Python version, backend, encoder and expected source page. Include the actual answer and the smallest fictional input that reproduces the problem. Replace names, account numbers and private clauses. Keep original client documents, credentials, database files and model caches out of issues and pull requests.

## Submit a change

1. Branch from `main` and keep the change focused on one behavior.
2. For a retrieval fix, add a regression case in `test_analyzer.py`. Include a conflicting document from another period or company to check filter isolation.
3. Run the tests and demo. For integration changes, include the package versions and the backend you exercised.
4. In the pull request, describe the user-visible change, show a before-and-after answer and flag any need to rebuild existing indexes.

A reviewer should be able to trace each answer to the named file and page. If a change affects extraction, check page boundaries and explain how it handles empty pages.
