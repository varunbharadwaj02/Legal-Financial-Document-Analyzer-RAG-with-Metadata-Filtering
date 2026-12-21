# Legal & Financial Document Analyzer

**[Try Folio in your browser](https://folio-analyzer-vb02.normalbasil32.chatgpt.site/)** · [Web source](web/)

Select a fictional filing, contract or earnings call, or open a text PDF or UTF-8 TXT file. Ask a question, then click its page citation to highlight the source. Try “What were the main risk factors?” on the two Northstar filings.

Folio searches one document at a time in browser memory using word overlap, phrase matches and financial terms. It quotes the highest-ranked sentence. Refreshing clears opened files and chat history. Files stay on your device. The demo supports files up to 20 MB each and PDFs up to 300 pages. Scans need OCR first.

To run the web demo locally, use `python -m http.server 8000 --bind 127.0.0.1 --directory web` and open [localhost:8000](http://localhost:8000/). The browser edition includes [PDF.js 6.5.438](https://www.npmjs.com/package/pdfjs-dist/v/6.5.438) under its [Apache 2.0 license](web/vendor/LICENSE). The Python version below adds persistent indexes, metadata filters and optional model integrations.

Ask a question about a filing, earnings call or contract and trace the answer to a sentence, file and page. Filter by company, year, quarter and document type before ranking passages. The default Python CLI runs offline with SQLite.

## Try it in one minute

With Python 3.11 or 3.12 installed, run these commands in a terminal. On Windows, use `py -3.11` if your `python` command selects another version.

~~~sh
git clone https://github.com/varunbharadwaj02/Legal-Financial-Document-Analyzer-RAG-with-Metadata-Filtering.git document-analyzer
cd document-analyzer
python demo.py
~~~

The demo indexes four fictional documents in a temporary directory. Northstar cites currency losses in Q2 and supplier delays in Q3. The last query isolates Vela’s contract from its earnings call. The demo checks each source, page and key phrase before printing the answer.

![Terminal output from the demo showing two quarterly risk disclosures and a contract notice period, each with a citation](docs/demo.svg)

## Query a persistent index

Run from the project folder. The following commands write to `data/` and return JSON with the applied filters, quotations and neighboring sentences.


~~~powershell
py -3.11 analyzer.py seed
py -3.11 analyzer.py ask "What were the risk factors for Q3 2025?" --company northstar --k 1
py -3.11 analyzer.py ask "How may a party terminate the contract?" --company vela --kind contract --k 1
py -3.11 -m unittest -v
~~~

The first query returns supplier delays and copper price volatility, source northstar-q3.txt, page 1. Change Q3 to Q2 to retrieve currency losses and customer concentration. The JSON response includes the matched sentence, surrounding context, applied filters and source metadata.

## Semantic retrieval and PDFs

Create a virtual environment for the optional integrations. In PowerShell, run the following commands and use the activated environment for subsequent examples.

~~~powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:NLTK_DATA = Join-Path $PWD ".venv\nltk_data"
python -m nltk.downloader -e -d "$env:NLTK_DATA" stopwords punkt_tab
~~~

The LlamaIndex sentence parser uses these NLTK resources. Set `NLTK_DATA` to the same directory when starting a new shell. The SQLite demo uses only the standard library.

### Index public documents

Install `requirements.txt`, then run these commands from the project folder. The public manifest downloads Apple's FY2025 Q3 Form 10-Q, Alphabet's Q3 2025 earnings call transcript and the 2024 Microsoft Services Agreement directly from their publishers. Filing and earnings periods use the issuer's fiscal labels. Contract metadata uses the effective date's calendar quarter. The manifest in `samples/public.json` records the source URLs.

~~~powershell
python analyzer.py --backend chroma --encoder minilm seed --public --engine llama
python analyzer.py --backend chroma --encoder minilm ask "How did Google Cloud revenue change in Q3 2025?" --company alphabet --kind earnings --model llama3.2:latest
python check_retrieval.py --backend chroma
~~~

The generated-answer command requires Ollama running locally with the named model installed. With PostgreSQL configured as described below, substitute `--backend postgres` in all three commands. To ingest with Unstructured, install `requirements-ocr.txt` and add `--parser unstructured` to the seed command. Use a fresh index when comparing parsers. The retrieval check runs three scoped questions, validates the passage metadata and context, then reports median and maximum warm latency across 15 queries including embedding time.

~~~powershell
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
| ask ... --model qwen2.5:3b | Composes a cited extractive answer using the installed Ollama model on localhost. Default output quotes the matched sentences. |

To use PostgreSQL, start a pgvector-enabled database. For example, with Docker Desktop running:

~~~powershell
docker run --name rag-postgres -e POSTGRES_PASSWORD=localdemo -p 127.0.0.1:5433:5432 -d pgvector/pgvector:pg16
$env:DATABASE_URL = "postgresql://postgres:localdemo@localhost:5433/postgres"
.\.venv\Scripts\python analyzer.py --backend postgres seed
.\.venv\Scripts\python analyzer.py --backend postgres ask "What were the risk factors for Q2 2025?" --company northstar --k 1
~~~

The database role needs permission to enable the vector extension on first use. To use generated answers, start Ollama and pull the chosen model. Responses include retrieved passages for checking model claims. The generator selects passages from the retrieved windows. Each selected quotation must occur in its cited source window. If the model supplies only unverifiable quotations, the CLI returns the original retrieved sentences.

## Index behavior

Explicit filters cover company, filing year, quarter and document kind. Year and quarter can also be inferred from the question. Explicit flags take precedence. Comparisons across multiple periods can be run as separate queries. Supply company and kind as flags. Use --data before the subcommand to choose a local index directory.

The index is append-only for document revisions. Repeating an identical ingest deduplicates chunks. To replace a corpus, build a fresh index. Text fixtures have a single logical page and PDF citations use physical pages starting at 1. Sentence windows stay on their page. Neither PDF extraction nor model answers should substitute for checking the cited source.

Run python -m unittest -v to evaluate period isolation, contract filters, evidence windows, missing data and repeat ingestion. Chroma and LlamaIndex checks run when installed.

## Roadmap

- **Compare periods.** Return two independently scoped sets of citations for a question that spans quarters. Preserve the existing single-period JSON format.
- **Track revisions.** Let users select a filing revision and check that superseded passages stay out of results.
- **Measure retrieval quality.** Publish a small set of annotated public questions with expected pages and report how often the correct page appears among the first three results.

## Contributing

See the [contribution guide](CONTRIBUTING.md) for test commands and examples of useful bug reports. The [release notes](CHANGELOG.md) describe v1.0 and index compatibility. Original project code is available under the [MIT License](LICENSE). Publisher-hosted documents retain their respective rights.

