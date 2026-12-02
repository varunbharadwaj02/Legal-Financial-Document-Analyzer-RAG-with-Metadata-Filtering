import importlib.util
from io import BytesIO
import json
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path
from analyzer import Encoder, SQLiteStore, ChromaStore, chunks, ingest, ask, scope

SAMPLES = Path(__file__).parent/"samples"


class AnalyzerTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.encoder = Encoder("hash")
        self.store = SQLiteStore(self.folder/"db")
        self.seed(self.store)

    def seed(self, store):
        for entry in json.loads((SAMPLES/"manifest.json").read_text()):
            path = SAMPLES/entry.pop("file")
            ingest(store,self.encoder,path,entry)

    def test_period_filters_and_context(self):
        for quarter,expected in [("Q2","currency losses"),("Q3","supplier delays")]:
            r = ask(self.store,self.encoder,f"What were the risk factors for {quarter} 2025?",{"company":"northstar"},1)
            self.assertIn(expected,r["answer"])
            hit = r["evidence"][0]
            self.assertEqual((hit["page"],hit["quarter"]),(1,quarter))
            self.assertIn(hit["quote"],hit["context"])
            self.assertGreater(len(hit["context"]),len(hit["quote"]))

    def test_contract_type_company_and_empty_scope(self):
        r = ask(self.store,self.encoder,"How may a party terminate the contract?",{"company":"vela","kind":"contract"},2)
        self.assertIn("thirty days",r["answer"])
        self.assertTrue(all(h["kind"]=="contract" for h in r["evidence"]))
        self.assertEqual(ask(self.store,self.encoder,"risk factors",{"company":"absent"},2)["evidence"],[])

    def test_duplicate_ingestion(self):
        before = self.store.search(self.encoder.encode(["risk"])[0],{},20)
        self.seed(self.store)
        self.assertEqual(before,self.store.search(self.encoder.encode(["risk"])[0],{},20))

    def test_model_quote_must_match_its_cited_source(self):
        question = "What were the risk factors for Q3 2025?"
        filters = {"company": "northstar"}
        for proposed in ["supplier delays", "fabricated comparison period"]:
            content = json.dumps({"passages": [{"label": "S1", "quote": proposed}]})
            reply = BytesIO(json.dumps({"message": {"content": content}}).encode())
            with patch("analyzer.urlopen", return_value=reply):
                result = ask(self.store, self.encoder, question, filters, 1, model="test")
            expected = proposed if proposed == "supplier delays" else result["evidence"][0]["quote"]
            self.assertEqual(result["answer"], expected + " [S1]")

    def test_ambiguous_period(self):
        with self.assertRaises(ValueError):
            scope("Compare Q2 and Q3",{})
        self.assertEqual(scope("Compare Q2 and Q3",{"quarter":"Q2"}),{"quarter":"Q2"})

    @unittest.skipUnless(importlib.util.find_spec("chromadb"),"install chromadb")
    def test_chroma(self):
        store = ChromaStore(str(self.folder/"chroma"),"hash")
        self.addCleanup(store.close)
        self.seed(store)
        r = ask(store,self.encoder,"risk factors for Q3 2025",{"company":"northstar"},1)
        self.assertIn("supplier delays",r["answer"])

    @unittest.skipUnless(importlib.util.find_spec("llama_index"),"install llama-index-core")
    def test_llama_window(self):
        pairs = chunks("Copper prices rose. Supplier delays persisted. Management increased stock.","llama")
        self.assertEqual(len(pairs),3)
        self.assertIn(pairs[0][0],pairs[1][1])


if __name__ == "__main__":
    unittest.main()

