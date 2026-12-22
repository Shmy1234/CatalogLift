from importlib import import_module

from prepare import ROOT


class Dense:
    def __init__(self, titles):
        self.np = import_module("numpy")
        ort = import_module("onnxruntime")
        self.tokenizer = import_module("tokenizers").Tokenizer.from_file(str(ROOT / "dense.json"))
        self.tokenizer.enable_truncation(max_length=256)
        self.tokenizer.enable_padding()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 4
        self.session = ort.InferenceSession(
            str(ROOT / "dense.onnx"), options, providers=["CPUExecutionProvider"]
        )
        self.keys = sorted(titles)
        self.matrix = self.np.concatenate(
            [
                self.encode([titles[k] for k in self.keys[i : i + 32]])
                for i in range(0, len(self.keys), 32)
            ]
        )

    def encode(self, texts):
        np = self.np
        enc = self.tokenizer.encode_batch(texts)
        mask = np.array([e.attention_mask for e in enc], dtype=np.int64)
        inputs = {
            "input_ids": np.array([e.ids for e in enc], dtype=np.int64),
            "attention_mask": mask,
            "token_type_ids": np.array([e.type_ids for e in enc], dtype=np.int64),
        }
        output = self.session.run(None, inputs)[0]
        vectors = (output * mask[:, :, None].astype(np.float32)).sum(axis=1)
        vectors /= mask.sum(axis=1, keepdims=True)
        vectors /= np.linalg.norm(vectors, axis=1, keepdims=True)
        if not np.isfinite(vectors).all():
            raise ValueError("Invalid embedding")
        return vectors

    def search(self, query):
        scores = self.matrix @ self.encode([query])[0]
        return [self.keys[i] for i in self.np.argsort(-scores, kind="stable")[:10]]

    def reference(self, query):
        scores = self.np.einsum("ij,j->i", self.matrix, self.encode([query])[0], dtype="float64")
        pairs = zip(self.keys, scores, strict=True)
        return [k for k, _ in sorted(pairs, key=lambda pair: (-pair[1], pair[0]))[:10]]
