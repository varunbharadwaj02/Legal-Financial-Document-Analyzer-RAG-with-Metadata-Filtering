"""Vector backends share exact-match filters and cosine ranking."""
import json
import math
import os
import sqlite3
from contextlib import closing

FIELDS = ("company", "year", "quarter", "kind")
COLUMNS = ("id", "source", "page", "sentence", "context", *FIELDS)


def predicates(filters):
    if filters.keys() - set(FIELDS):
        raise ValueError("Unknown metadata filter")
    return list(filters.items())


class SQLiteStore:
    def __init__(self, path):
        self.path = path
        with closing(sqlite3.connect(path)) as db:
            db.execute("CREATE TABLE IF NOT EXISTS chunks(id TEXT PRIMARY KEY,source TEXT,page INTEGER,sentence TEXT,context TEXT,company TEXT,year INTEGER,quarter TEXT,kind TEXT,embedding TEXT)")
            db.execute("CREATE INDEX IF NOT EXISTS scope ON chunks(company, year, quarter, kind)")

    def put(self, rows):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.executemany("INSERT OR REPLACE INTO chunks VALUES(?,?,?,?,?,?,?,?,?,?)",
                           [tuple(r[k] for k in COLUMNS)+(json.dumps(r["embedding"]),) for r in rows])

    def search(self, vector, filters, k):
        pairs = predicates(filters)
        where = " AND ".join(f"{key}=?" for key,_ in pairs) or "1=1"
        with closing(sqlite3.connect(self.path)) as db:
            db.row_factory = sqlite3.Row
            found = []
            for row in db.execute("SELECT * FROM chunks WHERE "+where,[v for _,v in pairs]):
                item = dict(row)
                score = math.fsum(a*b for a,b in zip(vector,json.loads(item.pop("embedding")),strict=True))
                found.append(dict(item, score=score))
        return sorted(found,key=lambda r:(-r["score"],r["id"]))[:k]


class ChromaStore:
    def __init__(self, path, space):
        import chromadb
        self.client = chromadb.PersistentClient(path=path)
        self.collection = self.client.get_or_create_collection(
            "sentences-"+space,metadata={"hnsw:space":"cosine"},embedding_function=None)

    def close(self):
        self.client.close()

    def put(self, rows):
        for i in range(0,len(rows),128):
            batch = rows[i:i+128]
            self.collection.upsert(ids=[r["id"] for r in batch],embeddings=[r["embedding"] for r in batch],
                documents=[r["sentence"] for r in batch],
                metadatas=[{k:r[k] for k in COLUMNS if k not in {"id","sentence"}} for r in batch])

    def search(self, vector, filters, k):
        terms = [{key: {"$eq":value}} for key,value in predicates(filters)]
        where = terms[0] if len(terms)==1 else {"$and":terms} if terms else None
        data = self.collection.query(query_embeddings=[vector],where=where,n_results=k,
                                     include=["documents","distances","metadatas"])
        return [dict(meta,id=uid,sentence=sentence,score=1-dist) for uid,meta,sentence,dist in
                zip(data["ids"][0],data["metadatas"][0],data["documents"][0],data["distances"][0])]


class PostgresStore:
    def __init__(self, dimension, space):
        import psycopg
        self.connect = lambda: psycopg.connect(os.environ["DATABASE_URL"])
        # space comes only from the fixed encoder choices.
        self.table = {"hash":"rag_chunks_hash","minilm":"rag_chunks_minilm"}[space]
        with self.connect() as db:
            db.execute("CREATE EXTENSION IF NOT EXISTS vector")
            db.execute(f"CREATE TABLE IF NOT EXISTS {self.table}(id text PRIMARY KEY,source text,page integer,sentence text,context text,company text,year integer,quarter text,kind text,embedding vector({dimension}))")
            db.execute(f"CREATE INDEX IF NOT EXISTS {self.table}_scope ON {self.table}(company,year,quarter,kind)")

    def put(self, rows):
        with self.connect() as db, db.cursor() as cur:
            cur.executemany(f"INSERT INTO {self.table} VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::vector) ON CONFLICT(id) DO NOTHING",
                            [tuple(r[k] for k in COLUMNS)+(json.dumps(r["embedding"]),) for r in rows])

    def search(self, vector, filters, k):
        from psycopg.rows import dict_row
        pairs = predicates(filters)
        where = " AND ".join(f"{key}=%s" for key,_ in pairs) or "TRUE"
        with self.connect() as db, db.cursor(row_factory=dict_row) as cur:
            cur.execute(f"SELECT {','.join(COLUMNS)}, 1-(embedding <=> %s::vector) AS score FROM {self.table} WHERE {where} ORDER BY score DESC,id LIMIT %s",
                        [json.dumps(vector),*[v for _,v in pairs],k])
            return cur.fetchall()

