# Legal / Financial Document Analyzer

Index company filings, earnings transcripts and contracts. Retrieve by sentence, display nearby context and answer with references to the source file and page. Four fictional text documents are included, with conflicting quarterly disclosures to exercise the filters.

## Quick start on Windows

Extract the ZIP, open PowerShell in this folder and use Python 3.11 or 3.12. The SQLite demo uses the Python standard library.

~~~powershell
py -3.11 analyzer.py seed
py -3.11 analyzer.py ask "What were the risk factors for Q3 2025?" --company northstar --k 1
py -3.11 analyzer.py ask "How may a party terminate the contract?" --company vela --kind contract --k 1
py -3.11 -m unittest -v
~~~

The first query returns supplier delays and copper price volatility, source northstar-q3.txt, page 1. Change Q3 to Q2 to retrieve currency losses and customer concentration. The JSON response includes the matched sentence, surrounding context, applied filters and source metadata.

## Semantic retrieval and PDFs

~~~powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python analyzer.py --backend chroma --encoder minilm seed --engine llama
.\.venv\Scripts\python analyzer.py --backend chroma --encoder minilm ingest .\filing.pdf --engine llama --company northstar --year 2025 --quarter Q3 --kind filing
.\.venv\Scripts\python analyzer.py --backend chroma --encoder minilm ask "What supply risks did management identify?" --company northstar --year 2025 --quarter Q3 --k 2
~~~

Supply your own filing.pdf for the ingest command. MiniLM downloads its embedding model on first use. LlamaIndex builds one sentence per search node with a neighboring sentence on each side, inside the same page. PyPDF2 reads text PDFs. For scans or complex layouts install requirements-ocr.txt and the system dependencies required by Unstructured for your chosen PDF strategy (including Poppler and Tesseract for OCR), then pass --parser unstructured at ingest.

## Storage and generation

| Option | Behavior |
| --- | --- |
| --backend sqlite | Local exact cosine search over filtered records. The default hash encoder measures lexical overlap. |
| --backend chroma | Persistent Chroma collection with native metadata predicates and cosine vector search. |
| --backend postgres | PostgreSQL with pgvector, parameterized metadata predicates and exact cosine ranking. |
| --encoder minilm | Learned sentence embeddings. Use the same backend and encoder when ingesting and querying. |
| ask ... --model qwen2.5:3b | Generates an answer from retrieved evidence using that installed Ollama model on localhost. Default output quotes the matched sentences. |

To use PostgreSQL, start a pgvector-enabled database. For example, with Docker Desktop running:

~~~powershell
docker run --name rag-postgres -e POSTGRES_PASSWORD=localdemo -p 127.0.0.1:5433:5432 -d pgvector/pgvector:pg16
$env:DATABASE_URL = "postgresql://postgres:localdemo@localhost:5433/postgres"
.\.venv\Scripts\python analyzer.py --backend postgres seed
.\.venv\Scripts\python analyzer.py --backend postgres ask "What were the risk factors for Q2 2025?" --company northstar --k 1
~~~

The database role needs permission to enable the vector extension on first use. To use generated answers, start Ollama and pull the chosen model. Responses include retrieved passages for checking model claims. The generator checks citation labels for validity. It does not verify factual entailment.

## Index behavior

Explicit filters cover company, filing year, quarter and document kind. Year and quarter can also be inferred from the question. Explicit flags take precedence. Comparisons across multiple periods can be run as separate queries. Supply company and kind as flags. Use --data before the subcommand to choose a local index directory.

The index is append-only for document revisions. Repeating an identical ingest deduplicates chunks. To replace a corpus, build a fresh index. Text fixtures have a single logical page and PDF citations use physical pages starting at 1. Sentence windows stay on their page. Neither PDF extraction nor model answers should substitute for checking the cited source.

Run python -m unittest -v to evaluate period isolation, contract filters, evidence windows, missing data and repeat ingestion. Chroma and LlamaIndex checks run when installed.

