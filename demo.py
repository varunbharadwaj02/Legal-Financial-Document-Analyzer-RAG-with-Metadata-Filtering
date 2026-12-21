"""Exercise the public CLI on fictional documents in a disposable SQLite index."""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory


def main():
    with TemporaryDirectory() as folder:
        command = [sys.executable, str(Path(__file__).with_name("analyzer.py")), "--data", folder]
        subprocess.run([*command, "seed"], check=True, stdout=subprocess.DEVNULL)
        cases = [
            ("northstar", "What were the risk factors for Q2 2025?", "filing", "northstar-q2.txt", "currency losses"),
            ("northstar", "What were the risk factors for Q3 2025?", "filing", "northstar-q3.txt", "supplier delays"),
            ("vela", "How may a party terminate the contract?", "contract", "vela-contract.txt", "thirty days"),
        ]
        for company, question, kind, source, phrase in cases:
            output = subprocess.check_output(
                [*command, "ask", question, "--company", company, "--kind", kind, "--k", "1"],
                text=True,
            )
            result = json.loads(output)
            hit, = result["evidence"]
            if hit["source"] != source or phrase not in hit["quote"] or hit["page"] != 1:
                raise RuntimeError(f"Unexpected evidence for {question}: {hit}")
            print(f"{company.title()}  |  {question}")
            print(result["answer"])
            print(f"[{hit['label']}] {hit['source']}, page {hit['page']}\n")


if __name__ == "__main__":
    main()
