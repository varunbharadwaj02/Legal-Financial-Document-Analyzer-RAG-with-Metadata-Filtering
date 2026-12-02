"""Check scoped retrieval and measure warm query latency on the public corpus."""
import argparse
import json
from pathlib import Path
from statistics import median
from time import perf_counter

from analyzer import ChromaStore, Encoder, PostgresStore, ask


QUERIES = [
    ("What were the risk factors for Q3 2025?", "apple", "filing", 2025),
    ("What drove Google Cloud revenue in Q3 2025?", "alphabet", "earnings", 2025),
    ("How does binding arbitration work in Q3 2024?", "microsoft", "contract", 2024),
]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--backend", choices=("chroma", "postgres"), required=True)
    cli.add_argument("--encoder", choices=("minilm", "hash"), default="minilm")
    cli.add_argument("--data", type=Path, default=Path("data"))
    args = cli.parse_args()
    encoder = Encoder(args.encoder)
    store = (ChromaStore(str(args.data/"chroma"), args.encoder) if args.backend == "chroma"
             else PostgresStore(384, args.encoder))
    times = []
    try:
        for iteration in range(6):
            for question, company, kind, year in QUERIES:
                start = perf_counter()
                evidence = ask(store, encoder, question, {"company": company, "kind": kind}, 3)["evidence"]
                elapsed = (perf_counter() - start) * 1000
                if len(evidence) != 3 or any(
                    (hit["company"], hit["kind"], hit["year"], hit["quarter"]) != (company, kind, year, "Q3")
                    or hit["page"] < 1 or hit["quote"] not in hit["context"] for hit in evidence
                ):
                    raise RuntimeError(f"Incomplete or out-of-scope evidence for {question}")
                if iteration:
                    times.append(elapsed)
        print(json.dumps(dict(backend=args.backend, encoder=args.encoder, queries=len(times),
                              median_ms=round(median(times), 2), maximum_ms=round(max(times), 2))))
    finally:
        if isinstance(store, ChromaStore):
            store.close()


if __name__ == "__main__":
    main()
