from sentence_transformers import SentenceTransformer, util

model = SentenceTransformer("all-MiniLM-L6-v2")

sources = [
"NASA has not confirmed alien life on Mars.",
"Scientists continue searching for microbial life.",
"NASA missions study Mars geology."
]

def search_evidence(text):

    query_embedding = model.encode(text)
    source_embeddings = model.encode(sources)

    scores = util.cos_sim(query_embedding, source_embeddings)

    best_score = scores.max().item()
    best_match = sources[scores.argmax()]

    if best_score < 0.4:
        return "No relevant evidence found."
    

    return best_match